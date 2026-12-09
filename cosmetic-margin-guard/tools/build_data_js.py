#!/usr/bin/env python3
"""Regenerate data/ingredients.js from data/ingredients.json.

The app loads the JS wrapper so it also works when index.html is opened
straight from disk (file://), where fetch() of a local JSON file is blocked.
Run after editing the JSON:

    python3 tools/build_data_js.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "ingredients.json"
DST = ROOT / "data" / "ingredients.js"


def main() -> int:
    data = json.loads(SRC.read_text(encoding="utf-8"))
    body = json.dumps(data, ensure_ascii=False, indent=2)
    header = (
        "/* Generated from data/ingredients.json by tools/build_data_js.py.\n"
        " * Do not edit by hand: change the JSON, then re-run the builder.\n"
        " */\n"
    )
    DST.write_text(header + "window.CMG_DATA = " + body + ";\n", encoding="utf-8")
    print(f"wrote {DST.relative_to(ROOT)} ({DST.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
