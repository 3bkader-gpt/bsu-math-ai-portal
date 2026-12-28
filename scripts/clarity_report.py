#!/usr/bin/env python3
"""Fetch Microsoft Clarity UX friction & drop-off insights for BSU Math AI Portal."""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def main() -> None:
    _load_env(ROOT / ".env")
    token = os.environ.get("CLARITY_API_TOKEN", "").strip()
    if not token:
        raise SystemExit("Missing CLARITY_API_TOKEN in .env")

    days = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    dimension = sys.argv[2] if len(sys.argv) > 2 else "URL"
    params = urllib.parse.urlencode({"numOfDays": days, "dimension1": dimension})
    url = f"https://www.clarity.ms/export-data/api/v1/project-live-insights?{params}"

    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            print(f"STATUS={resp.status} METRICS={len(data) if isinstance(data, list) else 1}")
            for metric in (data if isinstance(data, list) else [data]):
                name = metric.get("metricName", "unknown")
                info = metric.get("information", [])
                print(f"\n=== {name} ({len(info)} rows) ===")
                for row in info[:8]:
                    print(" ", json.dumps(row, ensure_ascii=False))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise SystemExit(f"Clarity API HTTP {exc.code}: {body}") from exc


if __name__ == "__main__":
    main()
