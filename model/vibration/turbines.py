"""Score the app's demo turbines with the gearbox failure detection model and write the app's JSON.

Each demo turbine is assigned one real NREL GRC recording in app_turbines.json (fixed before this was
run). A recording is scored by the cross-validation fold model that did not see it in training, built
exactly as in `gearbox_failure_detection.py evaluate`, so each result is a held-out result.

Run `gearbox_failure_detection.py evaluate` first: the summary counts are read from its files table.

  model/.venv/bin/python model/vibration/turbines.py

Writes src/data/generated/vibration.json. This repo is public and NREL data is team use only, so the
JSON holds only summary numbers per recording (shares of seconds in alarm, longest alarm runs, counts):
no signals, features, model weights or per-second values.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

import gearbox_failure_detection as gfd

HERE = Path(__file__).resolve().parent
CONFIG = HERE / "app_turbines.json"
OUT = HERE.parents[1] / "src" / "data" / "generated" / "vibration.json"
DETECTORS = {"q": "q_alarm", "t2": "t2_alarm", "sofm": "sofm_alarm", "fused": "fused_alarm"}
PAIRS = [(2 * k + 1, 2 * k + 2) for k in range(5)]  # the folds of evaluate()


def longest_run(alarm):
    run = best = 0
    for a in alarm:
        run = run + 1 if a else 0
        best = max(best, run)
    return best


def fold_detector(df, number, inputs):
    """The evaluate() fold model whose held-out pair contains this recording number."""
    k = next(i for i, p in enumerate(PAIRS) if number in p)
    cal = PAIRS[(k + 1) % 5]
    train = [i for p in PAIRS if p not in (PAIRS[k], cal) for i in p]
    det = gfd.Detector(gfd.SETS[inputs]).fit(gfd.pick(df, "H", train), gfd.pick(df, "H", cal),
                                             gfd.pick(df, "D", train))
    return k + 1, det


def status_of(runs):
    if runs["fused"] >= gfd.PERSIST_S:
        return "critical"
    if max(runs[d] for d in ("q", "t2", "sofm")) >= gfd.PERSIST_S:
        return "monitor"
    return "healthy"


def texts(status, shares, seconds):
    pct = {d: f"{shares[d]:.0%}" for d in shares}
    detail = f"Q {pct['q']}, T² {pct['t2']}, SOFM {pct['sofm']} of {seconds} s"
    if status == "critical":
        return ("Gearbox vibration deviates from the healthy reference: fused alarm in "
                f"{pct['fused']} of {seconds} s ({detail}).", "Inspect gearbox")
    if status == "monitor":
        return ("One vibration detector deviates from the healthy reference for at least "
                f"{gfd.PERSIST_S} s, but the fused alarm does not fire ({detail}).", "Watch gearbox vibration")
    return f"Gearbox vibration is within the healthy reference ({detail}).", None


def evaluation_summary(inputs):
    files = pd.read_csv(gfd.TABLES / "gearbox_failure_detection_files.csv")
    gain = pd.read_csv(gfd.TABLES / "gearbox_failure_detection_gain_test.csv")
    f = files[files.inputs == inputs]
    count = lambda g: (int(f[f.gearbox == g].file_alarm.sum()), int((f.gearbox == g).sum()))  # noqa: E731
    (d_hit, d_n), (h_hit, h_n) = count("damaged"), count("healthy")
    g1 = gain[(gain.inputs == inputs) & (gain.gain_db == 1)].fused_alarm.iloc[0]
    return {"folds": 5, "damagedAlarmed": d_hit, "damaged": d_n, "healthyAlarmed": h_hit, "healthy": h_n,
            "oneSensorPlus1dbFusedShare": round(float(g1), 4)}, files


def main():
    cfg = json.loads(CONFIG.read_text())
    inputs = cfg["inputs"]
    df = gfd.load_features()
    evaluation, files = evaluation_summary(inputs)
    rows = []
    for turbine_id, recording in cfg["turbines"].items():
        group, number = recording[0], int(recording[1:])
        fold, det = fold_detector(df, number, inputs)
        f = gfd.pick(df, group, [number])
        out = det.predict(f)
        shares = {d: round(float(out[c].mean()), 4) for d, c in DETECTORS.items()}
        runs = {d: longest_run(out[c]) for d, c in DETECTORS.items()}
        status = status_of(runs)
        diagnosis, action = texts(status, shares, len(out))
        # Must equal the evaluate() result for the same held-out recording.
        ref = files[(files.inputs == inputs) & (files.file == recording)].iloc[0]
        assert abs(ref.fused_alarm - shares["fused"]) < 1e-3, (recording, ref.fused_alarm, shares["fused"])
        res = pd.Series(det.aann.statistics(f[det.inputs].to_numpy())[2].mean(axis=0), index=det.inputs)
        top = res.groupby(res.index.str.split("_").str[0]).sum().sort_values(ascending=False) / res.sum()
        print(f"{turbine_id} <- {recording} (fold {fold}): {status}; shares {shares}; longest runs {runs}; "
              f"largest residual share (does not locate damage): "
              + ", ".join(f"{c} {v:.0%}" for c, v in top.head(3).items()))
        rows.append({"turbineId": turbine_id, "recording": recording,
                     "recordingFrom": "healthy" if group == "H" else "damaged",
                     "heldOutFold": fold, "seconds": int(len(out)), "status": status,
                     "share": shares, "longestRunS": runs, "diagnosis": diagnosis, "action": action})
    payload = {
        "_note": "Generated by model/vibration/turbines.py. Summary numbers only (NREL data is team use only).",
        "method": "Nonlinear PCA (auto-associative neural network) and a self-organising map, after Kim et al. "
                  "(2011), NREL/CP-5000-51653. Q, T² and SOFM alarms, 2 of 3 fused.",
        "source": "NREL Gearbox Reliability Collaborative: 750 kW test gearbox on a dynamometer, one healthy "
                  "and one damaged gearbox, 60 s at 40 kHz per recording, one operating condition.",
        "dataNote": "Real recordings from a test-rig gearbox, assigned to the demo turbines. They were not "
                    "measured on these turbines.",
        "limits": "One healthy and one damaged gearbox: damage cannot be separated from differences between "
                  "the two gearboxes, their sensor mounting or test dates. No history, so no early warning or "
                  "remaining life.",
        "inputs": inputs,
        "persistS": gfd.PERSIST_S,
        "statusRule": {k: v for k, v in cfg["status_rule"].items() if not k.startswith("_")},
        "evaluation": evaluation,
        "turbines": rows,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {OUT.relative_to(HERE.parents[1])}")


if __name__ == "__main__":
    np.seterr(all="ignore")
    main()
