# CYBERSHIELD AI 2.0 — Detection Rules (`RULE-BASED BASELINE`)

> **Implementation:** `src/services/detection/ruleBasedDetector.ts`  
> **Randomness:** ZERO (`Math.random()` is never used).  
> **Scope:** Deterministic temporary baseline until genuine ML models (Phase 12).

| Rule ID | Title | Default Condition | Weight | False-Positive Consideration |
|---|---|---|---|---|
| `RB-PORT-001` | Unusual / High-Risk Destination Port | `destPort ∈ [4444, 31337, 1337, 6667, 8888]` | `+0.35` | Internal tooling or test harnesses |
| `RB-PKT-002` | Abnormal Packet Size | `packetSize < 20` or `> 8000` B | `+0.25` | Jumbo frames or TCP keep-alives |
| `RB-DUR-003` | Extreme Connection Duration | `durationSec < 0.01` or `> 300` s | `+0.20` | WebSocket/SSH tunnels, health probes |
| `RB-EGR-004` | High Outbound-to-Inbound Ratio | `bytesOut >= 10000` and `ratio >= 5x` | `+0.30` | Authorized backups or uploads |
| `RB-LAT-005` | Internal SMB (Port 445) | `direction == "internal"` and `destPort == 445` | `+0.20` | Windows file shares / domain admin |
| `RB-SSH-006` | Elevated SSH Volume | `destPort == 22` and `bytesOut > 20000` | `+0.15` | SCP/SFTP or Git-over-SSH |

The summed weight is capped at `1.00` and labeled **Rule Score** (never ML probability or confidence).
