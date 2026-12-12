"""Step 2 check: the config matches the real CARE files on Hugging Face.

Run:  python model/check_data.py
Reads only event_info.csv, feature_description.csv and one header line per farm.
"""

from __future__ import annotations

import sys

from care import config, farm_columns, read_columns, read_event_info, read_feature_description

FARM_C_SEARCH = ["wind", "rotor", "ambient", "outside", "gear", "oil", "planet", "bearing", "filter"]


def describe(features, column: str) -> str:
    base = column.rsplit("_", 1)[0]
    row = features[features["sensor_name"] == base]
    if row.empty:
        return "(no description)"
    r = row.iloc[0]
    return f"{r['description']} [{r['unit']}]"


def check_farm(farm: str) -> int:
    problems = 0
    print(f"\n=== Farm {farm} ===")
    events = read_event_info(farm)
    labels = events["event_label"].value_counts().to_dict()
    print(f"event_info: {len(events)} events {labels}")

    ev_cfg = config()["events"][farm]
    for key, ids in ev_cfg.items():
        if not isinstance(ids, list):
            continue
        missing = sorted(set(ids) - set(events["event_id"]))
        if missing:
            problems += 1
            print(f"  MISSING {key}: {missing}")
        else:
            sub = events[events["event_id"].isin(ids)]
            print(f"  {key}: {len(ids)} ok, labels {sub['event_label'].value_counts().to_dict()}")

    features = read_feature_description(farm)
    sample = int(events["event_id"].iloc[0])
    header = set(read_columns(farm, sample))
    print(f"dataset {sample}.csv: {len(header)} columns")
    for role, col in farm_columns(farm).items():
        ok = col in header
        problems += not ok
        print(f"  {'ok ' if ok else 'MISSING'} {role:24s} {col:18s} {describe(features, col)}")

    if farm == "C":
        print("\nFarm C candidate sensors (from feature_description.csv):")
        desc = features["description"].astype(str)
        mask = desc.str.lower().str.contains("|".join(FARM_C_SEARCH))
        for _, r in features[mask].iterrows():
            print(f"  {r['sensor_name']:16s} {r['description']} [{r['unit']}]")
    return problems


def main() -> None:
    farms = sys.argv[1:] or ["A", "B", "C"]
    problems = sum(check_farm(f) for f in farms)
    print(f"\n{problems} problem(s)")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
