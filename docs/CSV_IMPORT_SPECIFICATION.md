# CYBERSHIELD AI 2.0 — CSV Import Specification

> **Service:** `src/services/network/csvImportService.ts`  
> **UI:** `src/components/traffic/CsvImportPanel.tsx`

## 1. Validation Rules
- **File Extensions:** `.csv`, `.txt` only.
- **Size Limit:** `2 MB` (`MAX_CSV_FILE_BYTES`) for safe local browser parsing.
- **Required Columns (case-insensitive alias detection):** `sourceIP` (`source_ip`, `src_ip`, `src`), `destIP` (`dest_ip`, `dst_ip`, `dst`), `protocol`, `destPort` (`port`, `dest_port`), `durationSec` (`duration`), `bytesIn` (`bytes_in`), `bytesOut` (`bytes_out`).
- **Optional Columns:** `sourcePort`, `packetSize`, `timestamp`, `direction`.
- **No Silent Defaults:** Missing required headers reject the import immediately; rows with invalid IPv4 addresses, out-of-range ports (`1–65535`), missing protocols, negative/NaN numbers, or truncated column counts are excluded and reported individually by row number and field.
- **Provenance Labeling:** All imported records carry `dataSource: "imported_csv"` and display the `IMPORTED FILE / LOCAL SESSION` badge.
