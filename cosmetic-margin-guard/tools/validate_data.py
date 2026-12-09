#!/usr/bin/env python3
"""Validate the ingredient / regulatory dataset before publishing.

Checks that every ingredient carries a status for all three markets, that
limits are numeric when present, that presets only reference known
ingredients and add up to a plausible 100%, and that ids are unique.

    python3 tools/validate_data.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "ingredients.json"

MARKETS = ("eu", "us", "kr")
STATUSES = {"allowed", "restricted", "prohibited"}
CATEGORIES = {
    "Solvent", "Humectant", "Active", "Preservative", "Antioxidant", "Botanical",
    "Emollient", "Emulsifier", "UV filter", "Fragrance", "Thickener", "Chelator", "Soothing", "Surfactant",
}


def fail(errors: list[str], msg: str) -> None:
    errors.append(msg)


def main() -> int:
    errors: list[str] = []
    data = json.loads(SRC.read_text(encoding="utf-8"))

    ids = [i["id"] for i in data["ingredients"]]
    if len(ids) != len(set(ids)):
        fail(errors, "duplicate ingredient ids")

    for ing in data["ingredients"]:
        iid = ing.get("id", "?")
        for field in ("inci", "ko", "category", "fn", "price"):
            if ing.get(field) in (None, ""):
                fail(errors, f"{iid}: missing {field}")
        if ing["price"] < 0:
            fail(errors, f"{iid}: negative price")
        if ing.get("category") not in CATEGORIES:
            fail(errors, f"{iid}: unknown category {ing.get('category')!r}")
        for mk in MARKETS:
            entry = ing.get("markets", {}).get(mk)
            if not entry:
                fail(errors, f"{iid}: missing market {mk}")
                continue
            if entry.get("status") not in STATUSES:
                fail(errors, f"{iid}/{mk}: bad status {entry.get('status')!r}")
            limits = entry.get("limits")
            if limits is not None:
                if not isinstance(limits, dict) or not limits:
                    fail(errors, f"{iid}/{mk}: limits must be a non-empty object")
                else:
                    for k, v in limits.items():
                        if not isinstance(v, (int, float)) or v < 0 or v > 100:
                            fail(errors, f"{iid}/{mk}: limit {k}={v!r} out of range")
            if entry.get("status") == "restricted" and limits is None and not entry.get("claimOnly"):
                fail(errors, f"{iid}/{mk}: restricted without limits")
            if entry.get("status") == "prohibited" and limits:
                fail(errors, f"{iid}/{mk}: prohibited but carries limits")

    known = set(ids)
    preset_ids = [p["id"] for p in data["presets"]]
    if len(preset_ids) != len(set(preset_ids)):
        fail(errors, "duplicate preset ids")

    for p in data["presets"]:
        total = 0.0
        for line in p["formula"]:
            if line["id"] not in known:
                fail(errors, f"preset {p['id']}: unknown ingredient {line['id']}")
            if not (0 <= line["pct"] <= 100):
                fail(errors, f"preset {p['id']}: {line['id']} pct out of range")
            total += line["pct"]
        if not (95 <= total <= 100.5):
            fail(errors, f"preset {p['id']}: formula sums to {total:.2f}%")
        eco = p["economics"]
        for k in ("unitsPerBatch", "packaging", "conversion", "yieldLossPct", "freightPerUnit",
                  "clearancePerUnit", "sellInPrice", "targetMarginPct", "fixedCosts"):
            if k not in eco:
                fail(errors, f"preset {p['id']}: economics missing {k}")
        if eco.get("sellInPrice", 0) <= 0:
            fail(errors, f"preset {p['id']}: sell-in must be positive")

    # every market has the fields the app reads
    for m in data["markets"]:
        for k in ("id", "name", "vat", "duty", "complianceCost", "tradeTerms", "dutyNote", "regime", "tradeNote"):
            if k not in m:
                fail(errors, f"market {m.get('id')}: missing {k}")

    if errors:
        print("DATASET INVALID")
        for e in errors:
            print(" -", e)
        return 1

    print(f"OK · {len(ids)} ingredients · {len(data['presets'])} presets · {len(data['markets'])} markets")
    for p in data["presets"]:
        print(f"  · {p['id']:<18} {sum(l['pct'] for l in p['formula']):6.2f}%  {len(p['formula'])} lines")
    return 0


if __name__ == "__main__":
    sys.exit(main())
