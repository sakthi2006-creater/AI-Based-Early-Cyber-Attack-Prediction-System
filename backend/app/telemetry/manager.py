from __future__ import annotations

import asyncio
from collections import deque
import logging
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger("cybershield.telemetry")

MAX_RECENT_EVENTS = 100
MAX_BROWSER_CONNECTIONS = 100
MAX_SENSOR_CONNECTIONS = 50


class TelemetryConnectionManager:
    """Process-local bounded WebSocket manager for authorized sensors and browser clients.

    Note: Single-process memory only — multi-worker deployments require Redis/shared pub-sub.
    """

    def __init__(self) -> None:
        self._browsers: dict[WebSocket, str] = {}  # ws -> user_id
        self._sensors: dict[str, WebSocket] = {}  # sensor_id -> ws
        self._recent_ids: deque[str] = deque(maxlen=MAX_RECENT_EVENTS)
        self._lock = asyncio.Lock()

    @property
    def connected_sensor_ids(self) -> list[str]:
        return sorted(self._sensors.keys())

    @property
    def browser_count(self) -> int:
        return len(self._browsers)

    async def register_browser(self, ws: WebSocket, user_id: str) -> bool:
        async with self._lock:
            if len(self._browsers) >= MAX_BROWSER_CONNECTIONS:
                return False
            self._browsers[ws] = user_id
            return True

    async def unregister_browser(self, ws: WebSocket) -> None:
        async with self._lock:
            self._browsers.pop(ws, None)

    async def register_sensor(self, sensor_id: str, ws: WebSocket) -> bool:
        async with self._lock:
            if sensor_id not in self._sensors and len(self._sensors) >= MAX_SENSOR_CONNECTIONS:
                return False
            self._sensors[sensor_id] = ws
            return True

    async def unregister_sensor(self, sensor_id: str) -> None:
        async with self._lock:
            self._sensors.pop(sensor_id, None)

    def is_duplicate(self, event_id: str) -> bool:
        if event_id in self._recent_ids:
            return True
        self._recent_ids.append(event_id)
        return False

    async def broadcast_to_browsers(self, message: dict[str, Any]) -> None:
        stale: list[WebSocket] = []
        async with self._lock:
            targets = list(self._browsers.keys())
        for ws in targets:
            try:
                await asyncio.wait_for(ws.send_json(message), timeout=2.0)
            except Exception:
                stale.append(ws)
        if stale:
            async with self._lock:
                for ws in stale:
                    self._browsers.pop(ws, None)


telemetry_manager = TelemetryConnectionManager()
