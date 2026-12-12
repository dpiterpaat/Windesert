"""Check that this port gives the same results as the original in the data repo.

Compares the tables that `gearbox_failure_detection.py evaluate` wrote to data/work/vibration/tables/
with the tables committed in the data repo (commit 7f9541d, cases/wind_diagnostics/results/tables/).
The data repo is private, so its tables are read from a local clone, never copied here.

Pass criteria (fixed before the first run):
  - files table: the same file-level alarm (file_alarm) for every input set and recording
  - every alarm share (q, t2, sofm, fused) in the files, gain and blend tables within 0.02
The Q and T2 ratio medians are printed for information only.

  model/.venv/bin/python model/vibration/check_port.py "/path/to/data-repo"
"""
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve()
OURS = HERE.parents[2] / "data" / "work" / "vibration" / "tables"
REF_SUBDIR = Path("cases/wind_diagnostics/results/tables")
SHARES = ["q_alarm", "t2_alarm", "sofm_alarm", "fused_alarm"]
TOL = 0.02
KEYS = {"files": ["inputs", "file"], "gain_test": ["inputs", "gain_db"],
        "blend_test": ["inputs", "damaged_power_share"]}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    ref_dir = Path(sys.argv[1]) / REF_SUBDIR
    ok = True
    for name, keys in KEYS.items():
        fname = f"gearbox_failure_detection_{name}.csv"
        ours, ref = pd.read_csv(OURS / fname), pd.read_csv(ref_dir / fname)
        m = ref.merge(ours, on=keys, suffixes=("_ref", "_port"), how="outer", indicator=True)
        if (m._merge != "both").any():
            print(f"{name}: rows missing on one side:\n{m[m._merge != 'both'][keys + ['_merge']]}")
            ok = False
        diff = pd.concat([(m[f"{s}_port"] - m[f"{s}_ref"]).abs() for s in SHARES], axis=1).max(axis=1)
        worst = diff.max()
        print(f"{name}: {len(m)} rows, largest alarm-share difference {worst:.4f} (limit {TOL})")
        if worst > TOL:
            ok = False
            print(m.loc[diff > TOL, keys + [f"{s}_{side}" for s in SHARES for side in ("ref", "port")]])
        if name == "files":
            changed = m[m.file_alarm_ref != m.file_alarm_port]
            print(f"files: file-level alarm differs for {len(changed)} of {len(m)} recordings")
            ok &= changed.empty
            for col in ("q_ratio_median", "t2_ratio_median"):
                rel = ((m[f"{col}_port"] - m[f"{col}_ref"]).abs() / m[f"{col}_ref"].abs()).max()
                print(f"files: {col} largest relative difference {rel:.2%} (information only)")
    print("PASS: the port reproduces the data repo's results" if ok else "FAIL: see the differences above")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
