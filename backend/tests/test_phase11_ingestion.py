from __future__ import annotations

import os
from pathlib import Path
import socket
import struct

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import make_url

from app.core.auth import hash_password
from app.core.config import Settings, get_settings
from app.core.rbac import READ_ONLY_ANALYST, SECURITY_ADMIN, SECURITY_ANALYST
from app.db.models import Role, User
from app.db.session import dispose_engines, get_session_factory
from app.ingestion.csv_parser import parse_csv_flows
from app.ingestion.pcap_parser import parse_pcap, parse_pcapng
from app.ingestion.suricata_parser import parse_suricata_eve
from app.ingestion.zeek_parser import parse_zeek_log
from app.main import create_app


def _build_eth_ipv4_tcp_packet(src_ip: str, dst_ip: str, sport: int, dport: int, payload: bytes = b"SECRET_SHOULD_NOT_STORE") -> bytes:
    eth = b"\xaa\xbb\xcc\xdd\xee\xff\x11\x22\x33\x44\x55\x66\x08\x00"
    tcp_hdr = struct.pack("!HHIIBBHHH", sport, dport, 1, 1, 0x50, 0x02, 8192, 0, 0)
    total_len = 20 + len(tcp_hdr) + len(payload)
    ip_hdr = struct.pack("!BBHHHBBH4s4s", 0x45, 0, total_len, 1, 0, 64, 6, 0, socket.inet_aton(src_ip), socket.inet_aton(dst_ip))
    return eth + ip_hdr + tcp_hdr + payload


def _build_synthetic_pcap(packets: list[tuple[int, int, bytes]]) -> bytes:
    buf = bytearray(struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
    for sec, usec, frame in packets:
        buf += struct.pack("<IIII", sec, usec, len(frame), len(frame))
        buf += frame
    return bytes(buf)


def _build_synthetic_pcapng(frame: bytes) -> bytes:
    # Section Header Block (little-endian)
    shb_body = struct.pack("<IHHq", 0x1A2B3C4D, 1, 0, -1)
    shb_len = 12 + len(shb_body)
    shb = struct.pack("<II", 0x0A0D0D0A, shb_len) + shb_body + struct.pack("<I", shb_len)

    # Interface Description Block (Ethernet linktype=1)
    idb_body = struct.pack("<HHI", 1, 0, 65535)
    idb_len = 12 + len(idb_body)
    idb = struct.pack("<II", 0x00000001, idb_len) + idb_body + struct.pack("<I", idb_len)

    # Enhanced Packet Block (4-byte padded frame)
    pad_len = (4 - (len(frame) % 4)) % 4
    epb_body = struct.pack("<IIIII", 0, 0x00050000, 0x12345678, len(frame), len(frame)) + frame + (b"\x00" * pad_len)
    epb_len = 12 + len(epb_body)
    epb = struct.pack("<II", 0x00000006, epb_len) + epb_body + struct.pack("<I", epb_len)
    return shb + idb + epb


# --- Pure Unit Parser Tests ---

def test_csv_parser_valid_and_invalid_rows():
    data = (
        "source_ip,dest_ip,source_port,dest_port,protocol,timestamp,duration_sec,bytes_in,bytes_out,direction\n"
        "192.0.2.10,10.0.0.5,54321,443,TCP,2026-12-25T10:00:00Z,1.5,1024,512,inbound\n"
        "bad-ip,10.0.0.5,1234,80,TCP,2026-12-25T10:01:00Z,0.5,100,200,inbound\n"
        "198.51.100.7,10.0.0.5,55555,99999,UDP,2026-12-25T10:02:00Z,0.2,64,64,inbound\n"
    ).encode("utf-8")
    res = parse_csv_flows(data)
    assert res.total_records == 3
    assert len(res.flows) == 1
    assert res.rejected_records == 2
    assert res.flows[0].source_ip == "192.0.2.10"
    assert res.flows[0].provenance == "imported_csv"


def test_zeek_tsv_and_json_parsers():
    tsv = (
        "#separator \\x09\n"
        "#path\tconn\n"
        "#fields\tts\tuid\tid.orig_h\tid.orig_p\tid.resp_h\tid.resp_p\tproto\tduration\torig_bytes\tresp_bytes\tconn_state\n"
        "1735120800.0\tCuid123\t192.0.2.20\t51234\t10.0.0.8\t22\ttcp\t2.5\t400\t800\tSF\n"
        "1735120810.0\tCuid124\t192.0.2.21\t51235\t10.0.0.8\t443\ttcp\t-\t-\t-\tS0\n"
    ).encode("utf-8")
    res_tsv = parse_zeek_log(tsv)
    assert len(res_tsv.flows) == 2
    assert res_tsv.rejected_records == 0
    assert res_tsv.flows[0].source_record_id == "Cuid123"
    assert res_tsv.flows[1].duration_sec is None  # unset '-' preserved as None

    jline = (
        '{"ts": 1735120900.0, "uid": "Cdns1", "id.orig_h": "10.0.0.5", "id.orig_p": 55000, "id.resp_h": "8.8.8.8", "id.resp_p": 53, "proto": "udp", "query": "example.org", "qtype_name": "A"}\n'
    ).encode("utf-8")
    res_json = parse_zeek_log(jline)
    assert len(res_json.events) == 1
    assert res_json.events[0].event_type == "dns"
    assert res_json.events[0].metadata["query"] == "example.org"


def test_suricata_eve_parser_preserves_provenance_and_skips_unsupported():
    eve = "\n".join([
        '{"timestamp":"2026-12-25T10:00:00.000000+0000","flow_id":1001,"event_type":"flow","src_ip":"192.0.2.30","src_port":50000,"dest_ip":"10.0.0.9","dest_port":443,"proto":"TCP","flow":{"pkts_toserver":5,"pkts_toclient":4,"bytes_toserver":500,"bytes_toclient":1200}}',
        '{"timestamp":"2026-12-25T10:00:01.000000+0000","flow_id":1002,"event_type":"alert","src_ip":"192.0.2.30","src_port":50001,"dest_ip":"10.0.0.9","dest_port":22,"proto":"TCP","alert":{"signature_id":2001219,"signature":"ET SCAN Potential SSH Scan","category":"Attempted Information Leak","severity":2}}',
        '{"timestamp":"2026-12-25T10:00:02.000000+0000","event_type":"stats"}',
        '{bad json line',
    ]).encode("utf-8")
    res = parse_suricata_eve(eve)
    assert len(res.flows) == 1
    assert len(res.events) == 1
    assert res.events[0].event_type == "alert"
    assert res.events[0].rule_signature_id == "2001219"
    assert res.skipped_records == 1
    assert res.rejected_records == 1


def test_pcap_and_pcapng_parsers_extract_metadata_only():
    pkt1 = _build_eth_ipv4_tcp_packet("192.0.2.40", "10.0.0.15", 40000, 443)
    pkt2 = _build_eth_ipv4_tcp_packet("192.0.2.40", "10.0.0.15", 40000, 443)
    pcap_bytes = _build_synthetic_pcap([(1735120800, 0, pkt1), (1735120802, 0, pkt2)])
    res = parse_pcap(pcap_bytes)
    assert len(res.flows) == 1
    assert res.flows[0].packets_out == 2
    assert res.flows[0].duration_sec == 2.0
    assert "SECRET_SHOULD_NOT_STORE" not in str(res.flows[0].metadata)

    # Truncated PCAP handled safely
    trunc = parse_pcap(pcap_bytes[:-10])
    assert trunc.rejected_records >= 1

    # PCAPNG
    pcapng_bytes = _build_synthetic_pcapng(pkt1)
    res_ng = parse_pcapng(pcapng_bytes)
    assert len(res_ng.flows) == 1
    assert res_ng.flows[0].source_ip == "192.0.2.40"
    assert res_ng.flows[0].dest_port == 443


# --- Live PostgreSQL 17 End-to-End Ingestion Test ---

def test_postgres_ingestion_api_rbac_dedup_and_audit():
    get_settings.cache_clear()
    base_url = get_settings().database_url.strip()
    if not base_url.startswith("postgresql"):
        pytest.skip("PostgreSQL DATABASE_URL not configured.")

    test_url = make_url(base_url).set(database="cybershield_ai_test").render_as_string(hide_password=False)
    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", test_url)

    command.upgrade(alembic_cfg, "head")
    # Reset disposable test tables cleanly without failing on cross-user duplicate checksums
    from app.db.base import Base
    _tmp_settings = Settings(app_env="test", database_url=test_url)
    from app.db.session import get_engine
    Base.metadata.drop_all(bind=get_engine(_tmp_settings))
    dispose_engines()
    command.stamp(alembic_cfg, "base")
    command.upgrade(alembic_cfg, "head")

    settings = Settings(
        app_env="test",
        database_url=test_url,
        session_cookie_secure=False,
        login_rate_limit_per_minute=50,
        rate_limit_requests_per_minute=500,
    )
    os.environ["DATABASE_URL"] = test_url
    get_settings.cache_clear()
    dispose_engines()

    try:
        factory = get_session_factory(settings)
        assert factory is not None
        with factory() as db:
            roles = {r.name: r for r in db.execute(select(Role)).scalars().all()}
            for role_name, email in [
                (SECURITY_ANALYST, "ing-analyst@example.org"),
                (SECURITY_ANALYST, "ing-analyst-2@example.org"),
                (SECURITY_ADMIN, "ing-secadmin@example.org"),
                (READ_ONLY_ANALYST, "ing-ro@example.org"),
            ]:
                db.add(User(
                    email=email,
                    display_name=role_name,
                    password_hash=hash_password("IngStrongPass!2026"),
                    is_active=True,
                    role_id=roles[role_name].id,
                ))
            db.commit()

        client = TestClient(create_app(settings_override=settings))

        # Unauthenticated upload -> 401
        csv_content = (
            "source_ip,dest_ip,source_port,dest_port,protocol,timestamp,duration_sec,bytes_in,bytes_out,direction\n"
            "192.0.2.77,10.0.0.22,52000,443,TCP,2026-12-25T12:00:00Z,3.2,2048,1024,inbound\n"
        ).encode("utf-8")
        assert client.post("/api/v1/ingestion/upload", files={"file": ("sample.csv", csv_content, "text/csv")}).status_code == 401

        # Read-only analyst upload -> 403
        ro = client.post("/api/v1/auth/login", json={"email": "ing-ro@example.org", "password": "IngStrongPass!2026"}).json()
        assert client.post(
            "/api/v1/ingestion/upload",
            files={"file": ("sample.csv", csv_content, "text/csv")},
            headers={"X-CSRF-Token": ro["csrf_token"]},
        ).status_code == 403
        client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": ro["csrf_token"]})

        # Security analyst uploads CSV, Zeek, Suricata, and PCAP
        an = client.post("/api/v1/auth/login", json={"email": "ing-analyst@example.org", "password": "IngStrongPass!2026"}).json()
        headers = {"X-CSRF-Token": an["csrf_token"]}

        up_csv = client.post("/api/v1/ingestion/upload", files={"file": ("sample_flows.csv", csv_content, "text/csv")}, headers=headers)
        assert up_csv.status_code == 201, up_csv.text
        batch_id = up_csv.json()["batch_id"]
        assert up_csv.json()["status"] == "Completed"
        assert up_csv.json()["accepted_records"] == 1

        # Duplicate upload by same user rejected with 409 referencing own batch_id
        dup = client.post("/api/v1/ingestion/upload", files={"file": ("sample_flows_copy.csv", csv_content, "text/csv")}, headers=headers)
        assert dup.status_code == 409
        assert dup.json()["error_code"] == "DUPLICATE_UPLOAD"
        assert batch_id in dup.json()["message"]

        # Second analyst uploading the exact same file gets an independent batch (per-uploader dedup)
        client.post("/api/v1/auth/logout", headers=headers)
        an2 = client.post("/api/v1/auth/login", json={"email": "ing-analyst-2@example.org", "password": "IngStrongPass!2026"}).json()
        headers2 = {"X-CSRF-Token": an2["csrf_token"]}
        up_an2 = client.post("/api/v1/ingestion/upload", files={"file": ("other_copy.csv", csv_content, "text/csv")}, headers=headers2)
        assert up_an2.status_code == 201, up_an2.text
        batch_id_2 = up_an2.json()["batch_id"]
        assert batch_id_2 != batch_id
        # Second analyst still cannot access first analyst's batch detail or list it
        assert client.get(f"/api/v1/ingestion/batches/{batch_id}").status_code == 403
        assert client.get("/api/v1/ingestion/batches").json()["total"] == 1
        assert client.get("/api/v1/ingestion/batches").json()["items"][0]["batch_id"] == batch_id_2
        # Second analyst uploading same file again IS deduplicated against their own batch
        dup_an2 = client.post("/api/v1/ingestion/upload", files={"file": ("other_copy_2.csv", csv_content, "text/csv")}, headers=headers2)
        assert dup_an2.status_code == 409
        assert dup_an2.json()["error_code"] == "DUPLICATE_UPLOAD"
        client.post("/api/v1/auth/logout", headers=headers2)

        # Security admin (ingestion:manage) CAN view both batches
        sa = client.post("/api/v1/auth/login", json={"email": "ing-secadmin@example.org", "password": "IngStrongPass!2026"}).json()
        assert client.get(f"/api/v1/ingestion/batches/{batch_id}").status_code == 200
        assert client.get(f"/api/v1/ingestion/batches/{batch_id_2}").status_code == 200
        assert client.get("/api/v1/ingestion/batches").json()["total"] == 2
        client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": sa["csrf_token"]})

        # Re-login first analyst to continue remaining format checks
        an = client.post("/api/v1/auth/login", json={"email": "ing-analyst@example.org", "password": "IngStrongPass!2026"}).json()
        headers = {"X-CSRF-Token": an["csrf_token"]}

        # Upload Suricata EVE JSON
        eve_bytes = (
            '{"timestamp":"2026-12-25T12:05:00Z","flow_id":555,"event_type":"alert","src_ip":"192.0.2.88","dest_ip":"10.0.0.3","dest_port":22,"proto":"TCP","alert":{"signature_id":2001,"signature":"Test SSH Alert"}}\n'
        ).encode("utf-8")
        up_eve = client.post("/api/v1/ingestion/upload", files={"file": ("eve.json", eve_bytes, "application/json")}, headers=headers)
        assert up_eve.status_code == 201
        assert up_eve.json()["file_format"] == "suricata_eve"

        # Upload synthetic PCAP
        pkt = _build_eth_ipv4_tcp_packet("192.0.2.99", "10.0.0.4", 44444, 80)
        pcap_bytes = _build_synthetic_pcap([(1735120800, 0, pkt)])
        up_pcap = client.post("/api/v1/ingestion/upload", files={"file": ("capture.pcap", pcap_bytes, "application/octet-stream")}, headers=headers)
        assert up_pcap.status_code == 201
        assert up_pcap.json()["file_format"] == "pcap"

        # Verify summary, batches, flows, and events queries (3 batches from analyst 1 + 1 independent batch from analyst 2)
        summary = client.get("/api/v1/ingestion/summary").json()
        assert summary["total_batches"] == 4
        assert summary["total_flows"] == 3
        assert summary["total_events"] == 1

        flows = client.get(f"/api/v1/ingestion/flows?batch_id={batch_id}").json()
        assert flows["total"] == 1
        assert flows["items"][0]["source_ip"] == "192.0.2.77"
        assert flows["items"][0]["provenance"] == "imported_csv"

        events = client.get("/api/v1/ingestion/events?event_type=alert").json()
        assert events["total"] == 1
        assert events["items"][0]["rule_signature_id"] == "2001"
    finally:
        dispose_engines()
        get_settings.cache_clear()
        os.environ.pop("DATABASE_URL", None)
