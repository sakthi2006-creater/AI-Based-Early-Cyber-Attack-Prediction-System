import type {
  CsvColumnMapping,
  CsvFieldKey,
  CsvImportSummary,
  CsvRequiredField,
  CsvRowIssue,
  NetworkDirection,
  NetworkFlowEvent,
} from "@/types/network";

export const MAX_CSV_FILE_BYTES = 2 * 1024 * 1024; // 2 MB local import guard

export const REQUIRED_CSV_FIELDS: CsvRequiredField[] = [
  "sourceIP",
  "destIP",
  "protocol",
  "destPort",
  "durationSec",
  "bytesIn",
  "bytesOut",
];

const HEADER_ALIASES: Record<CsvFieldKey, string[]> = {
  sourceIP: ["sourceip", "source_ip", "src_ip", "srcip", "src"],
  destIP: ["destip", "dest_ip", "destination_ip", "dst_ip", "dstip", "dst"],
  protocol: ["protocol", "proto"],
  destPort: ["port", "destport", "dest_port", "dst_port", "dport"],
  sourcePort: ["sourceport", "source_port", "src_port", "sport"],
  packetSize: ["packetsize", "packet_size", "pkt_size", "size"],
  durationSec: ["duration", "duration_sec", "dur"],
  bytesIn: ["bytesin", "bytes_in", "in_bytes", "rx_bytes"],
  bytesOut: ["bytesout", "bytes_out", "out_bytes", "tx_bytes"],
  timestamp: ["timestamp", "time", "ts"],
  direction: ["direction", "dir"],
};

const IPV4_REGEX = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function isValidIPv4(value: string): boolean {
  return IPV4_REGEX.test(value.trim());
}

/** RFC-4180 aware single CSV line parser supporting quoted commas & escaped quotes. */
export function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function detectCsvMapping(headers: string[]): CsvColumnMapping {
  const mapping: CsvColumnMapping = {};
  const normalized = headers.map((h) => h.trim().toLowerCase());

  (Object.keys(HEADER_ALIASES) as CsvFieldKey[]).forEach((field) => {
    const aliases = HEADER_ALIASES[field];
    const matchIdx = normalized.findIndex((h) => aliases.includes(h));
    if (matchIdx >= 0) {
      mapping[field] = headers[matchIdx];
    }
  });

  return mapping;
}

export function validateCsvFileMeta(fileName: string, fileSizeBytes: number): string | null {
  const lower = fileName.toLowerCase();
  if (!lower.endsWith(".csv") && !lower.endsWith(".txt")) {
    return "Unsupported file extension. Please upload a .csv file.";
  }
  if (fileSizeBytes === 0) {
    return "File is empty (0 bytes).";
  }
  if (fileSizeBytes > MAX_CSV_FILE_BYTES) {
    return `File exceeds the local browser import limit of ${MAX_CSV_FILE_BYTES / (1024 * 1024)} MB.`;
  }
  return null;
}

function parseNonNegativeNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function parsePort(raw: string | undefined): number | null {
  const n = parseNonNegativeNumber(raw);
  if (n === null || !Number.isInteger(n) || n < 1 || n > 65535) return null;
  return n;
}

export function parseCsvNetworkFlows(
  rawText: string,
  options: { fileName: string; fileSizeBytes?: number; customMapping?: CsvColumnMapping },
): CsvImportSummary {
  const fileSizeBytes = options.fileSizeBytes ?? new Blob([rawText]).size;
  const importedAt = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return {
      fileName: options.fileName,
      fileSizeBytes,
      totalRows: 0,
      validRows: 0,
      invalidRows: 0,
      headers: [],
      mapping: {},
      missingRequiredHeaders: [...REQUIRED_CSV_FIELDS],
      issues: [{ rowNumber: 0, field: "file", message: "CSV content is empty." }],
      records: [],
      importedAt,
    };
  }

  const headers = splitCsvLine(lines[0]);
  const mapping = options.customMapping ?? detectCsvMapping(headers);
  const missingRequiredHeaders = REQUIRED_CSV_FIELDS.filter((f) => !mapping[f] || !headers.includes(mapping[f]!));
  const issues: CsvRowIssue[] = [];
  const records: NetworkFlowEvent[] = [];

  if (missingRequiredHeaders.length > 0) {
    return {
      fileName: options.fileName,
      fileSizeBytes,
      totalRows: Math.max(0, lines.length - 1),
      validRows: 0,
      invalidRows: Math.max(0, lines.length - 1),
      headers,
      mapping,
      missingRequiredHeaders,
      issues: [
        {
          rowNumber: 1,
          field: "headers",
          message: `Missing required CSV column(s): ${missingRequiredHeaders.join(", ")}.`,
        },
      ],
      records: [],
      importedAt,
    };
  }

  const colIndex = (field: CsvFieldKey) => {
    const h = mapping[field];
    return h ? headers.indexOf(h) : -1;
  };

  for (let i = 1; i < lines.length; i += 1) {
    const rowNumber = i + 1;
    const cols = splitCsvLine(lines[i]);
    if (cols.length < headers.length) {
      issues.push({
        rowNumber,
        field: "row",
        message: `Expected ${headers.length} columns but found ${cols.length}.`,
        rawValue: lines[i],
      });
      continue;
    }

    const getVal = (field: CsvFieldKey) => {
      const idx = colIndex(field);
      return idx >= 0 ? cols[idx] : undefined;
    };

    const rowIssues: CsvRowIssue[] = [];

    const sourceIP = getVal("sourceIP") ?? "";
    if (!isValidIPv4(sourceIP)) {
      rowIssues.push({ rowNumber, field: "sourceIP", message: "Invalid IPv4 address.", rawValue: sourceIP });
    }

    const destIP = getVal("destIP") ?? "";
    if (!isValidIPv4(destIP)) {
      rowIssues.push({ rowNumber, field: "destIP", message: "Invalid IPv4 address.", rawValue: destIP });
    }

    const protocol = (getVal("protocol") ?? "").toUpperCase();
    if (!protocol) {
      rowIssues.push({ rowNumber, field: "protocol", message: "Protocol is required." });
    }

    const destPort = parsePort(getVal("destPort"));
    if (destPort === null) {
      rowIssues.push({ rowNumber, field: "destPort", message: "Port must be an integer between 1 and 65535.", rawValue: getVal("destPort") });
    }

    const durationSec = parseNonNegativeNumber(getVal("durationSec"));
    if (durationSec === null) {
      rowIssues.push({ rowNumber, field: "durationSec", message: "Duration must be a non-negative number.", rawValue: getVal("durationSec") });
    }

    const bytesIn = parseNonNegativeNumber(getVal("bytesIn"));
    if (bytesIn === null) {
      rowIssues.push({ rowNumber, field: "bytesIn", message: "Bytes In must be a non-negative number.", rawValue: getVal("bytesIn") });
    }

    const bytesOut = parseNonNegativeNumber(getVal("bytesOut"));
    if (bytesOut === null) {
      rowIssues.push({ rowNumber, field: "bytesOut", message: "Bytes Out must be a non-negative number.", rawValue: getVal("bytesOut") });
    }

    const rawSrcPort = getVal("sourcePort");
    const sourcePort = rawSrcPort ? parsePort(rawSrcPort) ?? undefined : undefined;
    if (rawSrcPort && sourcePort === undefined) {
      rowIssues.push({ rowNumber, field: "sourcePort", message: "Optional source port is invalid.", rawValue: rawSrcPort });
    }

    const rawPkt = getVal("packetSize");
    const packetSize = rawPkt ? parseNonNegativeNumber(rawPkt) ?? undefined : undefined;

    if (rowIssues.length > 0) {
      issues.push(...rowIssues);
      continue;
    }

    const rawDir = (getVal("direction") ?? "").toLowerCase();
    const direction: NetworkDirection =
      rawDir === "inbound" || rawDir === "outbound" || rawDir === "internal" ? rawDir : "internal";

    const rawTs = getVal("timestamp");
    const parsedEpoch = rawTs ? Date.parse(rawTs) : NaN;
    const epochMs = Number.isFinite(parsedEpoch) ? parsedEpoch : Date.parse("2026-12-21T15:30:00Z") - i * 1000;
    const timestamp = rawTs && Number.isFinite(parsedEpoch) ? rawTs : new Date(epochMs).toISOString().replace("T", " ").slice(0, 19) + " UTC";

    records.push({
      id: `csv-${rowNumber - 1}`,
      timestamp,
      epochMs,
      sourceIP,
      destIP,
      sourcePort,
      destPort: destPort!,
      protocol,
      durationSec: durationSec!,
      bytesIn: bytesIn!,
      bytesOut: bytesOut!,
      packetSize,
      direction,
      severity: "normal",
      detectorType: "None",
      dataSource: "imported_csv",
      sourceLabel: `Imported CSV (${options.fileName})`,
    });
  }

  return {
    fileName: options.fileName,
    fileSizeBytes,
    totalRows: Math.max(0, lines.length - 1),
    validRows: records.length,
    invalidRows: Math.max(0, lines.length - 1) - records.length,
    headers,
    mapping,
    missingRequiredHeaders: [],
    issues,
    records,
    importedAt,
  };
}

export function exportFlowsToCsv(flows: NetworkFlowEvent[]): string {
  const header = "id,timestamp,source_ip,dest_ip,source_port,dest_port,protocol,duration_sec,bytes_in,bytes_out,direction,severity,data_source";
  const rows = flows.map((f) =>
    [
      f.id,
      `"${f.timestamp}"`,
      f.sourceIP,
      f.destIP,
      f.sourcePort ?? "",
      f.destPort,
      f.protocol,
      f.durationSec,
      f.bytesIn,
      f.bytesOut,
      f.direction,
      f.severity,
      f.dataSource,
    ].join(","),
  );
  return [header, ...rows].join("\n");
}
