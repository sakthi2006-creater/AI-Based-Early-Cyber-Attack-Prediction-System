from __future__ import annotations

from datetime import datetime, timezone
from ipaddress import IPv4Address, IPv6Address
import struct

from app.ingestion.base import MAX_PCAP_PACKETS, MAX_RECORDS_PER_BATCH, NormalizedFlow, ParseResult

PCAP_MAGICS = {
    b"\xd4\xc3\xb2\xa1": ("<", 1_000_000.0),  # little-endian microseconds
    b"\xa1\xb2\xc3\xd4": (">", 1_000_000.0),  # big-endian microseconds
    b"\x4d\x3c\xb2\xa1": ("<", 1_000_000_000.0),  # little-endian nanoseconds
    b"\xa1\xb2\x3c\x4d": (">", 1_000_000_000.0),  # big-endian nanoseconds
}
PCAPNG_SHB_MAGIC = b"\x0a\x0d\x0d\x0a"


def _extract_ip_transport_metadata(frame: bytes, linktype: int) -> tuple[str, str, int | None, int | None, str] | None:
    """Extract metadata ONLY (src_ip, dst_ip, src_port, dst_port, proto). Never stores packet payloads."""
    offset = 0
    ethertype = 0

    if linktype == 1:  # Ethernet
        if len(frame) < 14:
            return None
        ethertype = struct.unpack("!H", frame[12:14])[0]
        offset = 14
        if ethertype == 0x8100 and len(frame) >= 18:  # 802.1Q VLAN
            ethertype = struct.unpack("!H", frame[16:18])[0]
            offset = 18
    elif linktype == 101:  # Raw IP
        if len(frame) < 1:
            return None
        version = frame[0] >> 4
        ethertype = 0x0800 if version == 4 else (0x86DD if version == 6 else 0)
    else:
        return None

    ip_bytes = frame[offset:]
    if ethertype == 0x0800:  # IPv4
        if len(ip_bytes) < 20:
            return None
        ihl = (ip_bytes[0] & 0x0F) * 4
        if ihl < 20 or len(ip_bytes) < ihl:
            return None
        proto_num = ip_bytes[9]
        src_ip = str(IPv4Address(ip_bytes[12:16]))
        dst_ip = str(IPv4Address(ip_bytes[16:20]))
        l4 = ip_bytes[ihl:]
    elif ethertype == 0x86DD:  # IPv6
        if len(ip_bytes) < 40:
            return None
        proto_num = ip_bytes[6]
        src_ip = str(IPv6Address(ip_bytes[8:24]))
        dst_ip = str(IPv6Address(ip_bytes[24:40]))
        l4 = ip_bytes[40:]
    else:
        return None

    if proto_num == 6 and len(l4) >= 4:  # TCP
        sp, dp = struct.unpack("!HH", l4[:4])
        return src_ip, dst_ip, sp, dp, "TCP"
    if proto_num == 17 and len(l4) >= 4:  # UDP
        sp, dp = struct.unpack("!HH", l4[:4])
        return src_ip, dst_ip, sp, dp, "UDP"
    if proto_num == 1:
        return src_ip, dst_ip, None, None, "ICMP"
    if proto_num == 58:
        return src_ip, dst_ip, None, None, "ICMPV6"
    return None


def _aggregate_packet(
    flows_map: dict[tuple[str, str, int | None, int | None, str], dict],
    meta: tuple[str, str, int | None, int | None, str],
    ts: datetime,
    orig_len: int,
) -> None:
    if meta not in flows_map:
        if len(flows_map) >= MAX_RECORDS_PER_BATCH:
            return
        flows_map[meta] = {
            "start": ts,
            "end": ts,
            "packets": 0,
            "bytes": 0,
        }
    entry = flows_map[meta]
    if ts < entry["start"]:
        entry["start"] = ts
    if ts > entry["end"]:
        entry["end"] = ts
    entry["packets"] += 1
    entry["bytes"] += orig_len


def _finalize_flows(flows_map: dict, fmt: str, result: ParseResult) -> ParseResult:
    provenance = "imported_pcap"
    for (src_ip, dst_ip, sp, dp, proto), stats in flows_map.items():
        duration = max(0.0, (stats["end"] - stats["start"]).total_seconds())
        result.flows.append(
            NormalizedFlow(
                source_ip=src_ip,
                dest_ip=dst_ip,
                source_port=sp,
                dest_port=dp,
                protocol=proto,
                timestamp=stats["start"],
                end_timestamp=stats["end"],
                duration_sec=duration,
                packets_out=stats["packets"],
                bytes_out=stats["bytes"],
                source_format=fmt,  # type: ignore[arg-type]
                provenance=provenance,
                metadata={"aggregation": "offline_packet_metadata_only"},
            )
        )
    return result


def parse_pcap(content: bytes) -> ParseResult:
    """Pure-Python offline classic PCAP metadata parser (no payload storage)."""
    result = ParseResult(file_format="pcap")
    if len(content) < 24:
        result.rejected_records = 1
        result.add_issue(0, "header", "File too short to be a valid PCAP capture.")
        return result

    magic = content[:4]
    if magic not in PCAP_MAGICS:
        result.rejected_records = 1
        result.add_issue(0, "magic", "Invalid PCAP magic bytes.")
        return result

    endian, ts_div = PCAP_MAGICS[magic]
    linktype = struct.unpack(f"{endian}I", content[20:24])[0]
    pos = 24
    pkt_count = 0
    flows_map: dict = {}

    while pos + 16 <= len(content):
        pkt_count += 1
        if pkt_count > MAX_PCAP_PACKETS:
            result.warning_count += 1
            result.add_issue(pkt_count, "limit", f"Stopped after {MAX_PCAP_PACKETS} packets.")
            break
        result.total_records += 1

        ts_sec, ts_sub, incl_len, orig_len = struct.unpack(f"{endian}IIII", content[pos:pos + 16])
        pos += 16
        if pos + incl_len > len(content):
            result.rejected_records += 1
            result.add_issue(pkt_count, "packet", "Truncated PCAP packet record.")
            break

        frame = content[pos:pos + incl_len]
        pos += incl_len
        meta = _extract_ip_transport_metadata(frame, linktype)
        if meta is None:
            result.skipped_records += 1
            continue

        ts = datetime.fromtimestamp(ts_sec + (ts_sub / ts_div), tz=timezone.utc)
        _aggregate_packet(flows_map, meta, ts, orig_len)

    return _finalize_flows(flows_map, "pcap", result)


def parse_pcapng(content: bytes) -> ParseResult:
    """Pure-Python offline PCAPNG metadata parser (SHB/IDB/EPB blocks, no payload storage)."""
    result = ParseResult(file_format="pcapng")
    if len(content) < 28 or content[:4] != PCAPNG_SHB_MAGIC:
        result.rejected_records = 1
        result.add_issue(0, "magic", "Invalid PCAPNG Section Header Block.")
        return result

    endian = "<"
    if content[8:12] == b"\x1a\x2b\x3c\x4d":
        endian = ">"
    elif content[8:12] != b"\x4d\x3c\x2b\x1a":
        result.rejected_records = 1
        result.add_issue(0, "bom", "Invalid PCAPNG byte-order magic.")
        return result

    pos = 0
    ifaces: list[int] = []
    pkt_count = 0
    flows_map: dict = {}

    while pos + 12 <= len(content):
        block_type, block_len = struct.unpack(f"{endian}II", content[pos:pos + 8])
        if block_len < 12 or pos + block_len > len(content):
            result.rejected_records += 1
            result.add_issue(pkt_count, "block", "Truncated or invalid PCAPNG block length.")
            break
        body = content[pos + 8:pos + block_len - 4]
        pos += block_len

        if block_type == 0x00000001 and len(body) >= 4:  # Interface Description Block
            linktype = struct.unpack(f"{endian}H", body[0:2])[0]
            ifaces.append(linktype)
        elif block_type == 0x00000006 and len(body) >= 20:  # Enhanced Packet Block
            pkt_count += 1
            if pkt_count > MAX_PCAP_PACKETS:
                result.warning_count += 1
                result.add_issue(pkt_count, "limit", f"Stopped after {MAX_PCAP_PACKETS} packets.")
                break
            result.total_records += 1
            iface_id, ts_high, ts_low, cap_len, orig_len = struct.unpack(f"{endian}IIIII", body[:20])
            linktype = ifaces[iface_id] if iface_id < len(ifaces) else 1
            frame = body[20:20 + cap_len]
            meta = _extract_ip_transport_metadata(frame, linktype)
            if meta is None:
                result.skipped_records += 1
                continue
            ts_us = (ts_high << 32) | ts_low
            ts = datetime.fromtimestamp(ts_us / 1_000_000.0, tz=timezone.utc)
            _aggregate_packet(flows_map, meta, ts, orig_len)

    return _finalize_flows(flows_map, "pcapng", result)
