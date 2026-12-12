#!/usr/bin/env python3
"""Windesert normal-behaviour model pipeline (layer A + alarm rule).

Usage (from the repo root, with the venv):
  model/.venv/bin/python model/pipeline.py tune     # farm A only, writes nothing frozen
  model/.venv/bin/python model/pipeline.py freeze   # writes model/frozen_config.json from DEFAULT_RULE
  model/.venv/bin/python model/pipeline.py blind    # farms B (+C if present) with the frozen rule
  model/.venv/bin/python model/pipeline.py export   # writes src/data/generated/*.json

Raw CARE CSVs live in data/ (git-ignored). Only small JSON goes into git.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

import os

# LightGBM on macOS needs libomp. Homebrew no longer supports Intel Macs, but scikit-learn's
# wheel ships libomp in sklearn/.dylibs, so point the dynamic loader there and restart once.
_SK_OMP = Path(__file__).resolve().parent / ".venv/lib/python3.12/site-packages/sklearn/.dylibs"
if sys.platform == "darwin" and _SK_OMP.exists() and str(_SK_OMP) not in os.environ.get("DYLD_LIBRARY_PATH", ""):
    os.environ["DYLD_LIBRARY_PATH"] = f"{_SK_OMP}:{os.environ.get('DYLD_LIBRARY_PATH', '')}"
    os.execv(sys.executable, [sys.executable, *sys.argv])

try:
    from lightgbm import LGBMRegressor

    def make_model():
        return LGBMRegressor(n_estimators=200, learning_rate=0.05, num_leaves=31,
                             min_child_samples=50, subsample=0.8, subsample_freq=1, verbose=-1)
    MODEL_NAME = "LightGBM"
except Exception:  # fallback per handoff (lightgbm needs libomp on macOS)
    from sklearn.ensemble import HistGradientBoostingRegressor

    def make_model():
        return HistGradientBoostingRegressor(max_iter=200, learning_rate=0.05)
    MODEL_NAME = "sklearn HistGradientBoostingRegressor"

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/wind_diagnostics/raw"
WORK = ROOT / "data/work"
OUT = ROOT / "src/data/generated"
CFG = ROOT / "model/frozen_config.json"

# Default two-level rule (handoff 0.13). Tuned on farm A only; frozen before B/C.
DEFAULT_RULE = {
    "alert": {"sigma": 2.0, "rows": 36},     # 2σ for 6 h
    "alarm": {"sigma": 3.0, "rows": 144},    # 3σ for 24 h
    "release": {"sigma": 1.0, "rows": 144},  # latching: off after 24 h below 1σ
    "smooth_rows": 6,                        # z is a 1 h rolling mean of the 10-min z
    "abs_margin_c": 5.0,                     # absolute limit: train max + 5 °C ...
    "abs_rows": 6,                           # ... for 1 h (6 rows)
    "valid_status": [0, 1, 2],               # evaluated rows; 3, 4, 5 break a run
    "train_status": [0, 2],                  # CARE "normal" statuses
    "sigma_from": "last 20% of train rows (held out from the fit)",
}

# Sensor maps by description (never by number across farms).
# target: (label, kind, component). kind "temp" alarms on a rise; "level" on either direction.
FARMS = {
    "A": {
        "dir": RAW / "care_edp_farm_a/Wind Farm A",
        "inputs": {"ambient": "sensor_0_avg", "wind": "wind_speed_3_avg",
                   "power": "power_30_avg", "rpm": "sensor_52_avg"},
        "targets": {
            "sensor_11_avg": ("Gearbox bearing (HSS) temperature", "temp", "Gearbox bearing"),
            "sensor_12_avg": ("Gear oil temperature", "temp", "Gear oil"),
            "sensor_13_avg": ("Generator bearing (DE) temperature", "temp", "Generator bearing"),
            "sensor_14_avg": ("Generator bearing (NDE) temperature", "temp", "Generator bearing"),
        },
        "sentinel_max": 200.0,  # generator bearing reaches 205 °C as a sentinel (0.5)
        "faults": {51: "Gearbox bearing", 72: "Gearbox bearing", 10: "Gearbox",
                   0: "Generator bearing", 40: "Generator bearing"},
        "groups": {51: "A-T21-gearbox", 72: "A-T21-gearbox"},
        "contrast": [22, 26, 42, 45, 68, 73, 84],
    },
    "B": {
        "dir": RAW / "care_farm_b",
        "inputs": {"ambient": "sensor_8_avg", "wind": "wind_speed_61_avg",
                   "power": "power_62_avg", "rpm": "sensor_25_avg"},
        "targets": {
            **{f"sensor_{n}_avg": (f"Gearbox bearing {i} temperature", "temp", "Gearbox bearing")
               for i, n in enumerate([34, 35, 36, 37], 1)},
            "sensor_38_avg": ("Gear oil inlet temperature", "temp", "Gear oil"),
            "sensor_39_avg": ("Gear oil tank temperature", "temp", "Gear oil"),
            "sensor_51_avg": ("Rotor bearing 1 temperature", "temp", "Main/rotor bearing"),
            "sensor_52_avg": ("Rotor bearing 2 temperature", "temp", "Main/rotor bearing"),
            "sensor_32_avg": ("Generator bearing 1 temperature", "temp", "Generator bearing"),
            "sensor_33_avg": ("Generator bearing 2 temperature", "temp", "Generator bearing"),
        },
        "sentinel_max": 200.0,
        "faults": {53: "Main/rotor bearing", 27: "Main/rotor bearing", 77: "Main/rotor bearing"},
        "groups": {},
        "contrast": [7, 19, 34],
    },
    "C": {
        "dir": RAW / "care_farm_c",
        "inputs": {},   # filled in from feature_description.csv, see FARM_C_* below
        "targets": {},
        "sentinel_max": 200.0,
        "faults": {12: "Gear oil system", 39: "Gear oil system", 49: "Gear oil system"},
        "groups": {},
        "contrast": [],
        "only_events": [12, 39, 49, 36, 54, 41, 88],
    },
}


def find_one(base: Path, name: str) -> Path:
    hits = sorted(base.rglob(name))
    if not hits:
        raise FileNotFoundError(f"{name} under {base}")
    return hits[0]


def event_info(farm: str) -> pd.DataFrame:
    ei = pd.read_csv(find_one(FARMS[farm]["dir"], "event_info.csv"), sep=";")
    if "asset" in ei.columns and "asset_id" not in ei.columns:
        ei = ei.rename(columns={"asset": "asset_id"})
    return ei


def dataset_path(farm: str, event_id: int) -> Path | None:
    hits = [p for p in FARMS[farm]["dir"].rglob(f"{event_id}.csv") if p.parent.name == "datasets"]
    return hits[0] if hits else None


def load(farm: str, event_id: int) -> pd.DataFrame | None:
    p = dataset_path(farm, event_id)
    if p is None:
        return None
    f = FARMS[farm]
    want = ["time_stamp", "asset_id", "id", "train_test", "status_type_id",
            *f["inputs"].values(), *f["targets"].keys()]
    head = pd.read_csv(p, sep=";", nrows=0).columns
    cols = [c for c in want if c in head]
    df = pd.read_csv(p, sep=";", usecols=cols)
    df["time_stamp"] = pd.to_datetime(df["time_stamp"])
    df = df.sort_values("id").reset_index(drop=True)
    for t in f["targets"]:
        if t in df and f["targets"][t][1] == "temp":
            df.loc[df[t] >= f["sentinel_max"], t] = np.nan
    return df


def features(df: pd.DataFrame, inputs: dict) -> tuple[pd.DataFrame, list[str]]:
    X = pd.DataFrame(index=df.index)
    for k, c in inputs.items():
        if c in df:
            X[k] = df[c]
    if "power" in X:  # thermal inertia: recent load drives temperature
        X["power_1h"] = X["power"].rolling(6, min_periods=1).mean()
        X["power_6h"] = X["power"].rolling(36, min_periods=1).mean()
    return X, list(X.columns)


def run_onset(on: np.ndarray, breaks: np.ndarray, need: int) -> int:
    """Index of the row where `need` consecutive qualifying rows are first reached, else -1."""
    n = 0
    for i in range(len(on)):
        if on[i]:
            n += 1
            if n >= need:
                return i
        else:
            n = 0
    return -1


def latched_span(z, valid, onset, rule) -> int:
    """Rows from onset until release (z below release sigma for release rows). Returns end index."""
    if onset < 0:
        return -1
    below = 0
    for i in range(onset, len(z)):
        if valid[i] and z[i] < rule["release"]["sigma"]:
            below += 1
            if below >= rule["release"]["rows"]:
                return i
        elif valid[i]:
            below = 0
    return len(z) - 1


def analyse(farm: str, event_id: int, rule: dict, ei_row: pd.Series, keep_series=False) -> dict | None:
    df = load(farm, event_id)
    if df is None:
        return None
    f = FARMS[farm]
    X, xcols = features(df, f["inputs"])
    status = df["status_type_id"].to_numpy()
    is_train = (df["train_test"] == "train").to_numpy()
    train_ok = is_train & np.isin(status, rule["train_status"])
    pred_rows = ~is_train
    label = ei_row["event_label"]
    end_id = int(ei_row["event_end_id"]) if label == "anomaly" else int(df["id"].max())
    start_id = int(ei_row["event_start_id"]) if label == "anomaly" else None
    ids = df["id"].to_numpy()
    window = pred_rows & (ids <= end_id)
    widx = np.where(window)[0]

    per_target = {}
    for t, (tlabel, kind, comp) in f["targets"].items():
        if t not in df or df.loc[train_ok, t].notna().sum() < 2000:
            continue
        tr = np.where(train_ok & df[t].notna().to_numpy())[0]
        cut = int(len(tr) * 0.8)
        fit_i, cal_i = tr[:cut], tr[cut:]
        m = make_model()
        m.fit(X.iloc[fit_i], df[t].iloc[fit_i])
        pred = m.predict(X)
        resid = df[t].to_numpy() - pred
        sigma = float(np.nanstd(resid[cal_i]))
        if not np.isfinite(sigma) or sigma <= 0:
            continue
        z = resid / sigma
        if kind != "temp":
            z = np.abs(z)
        valid = np.isin(status, rule["valid_status"]) & np.isfinite(z)
        zs = pd.Series(np.where(valid, z, np.nan)).rolling(rule["smooth_rows"], min_periods=3).mean().to_numpy()
        zw, vw = zs[widx], valid[widx] & np.isfinite(zs[widx])
        out = {"label": tlabel, "component": comp, "sigma": round(sigma, 3)}
        for lvl in ("alert", "alarm"):
            on = vw & (zw > rule[lvl]["sigma"])
            out[lvl] = int(widx[run_onset(on, None, rule[lvl]["rows"])]) if run_onset(on, None, rule[lvl]["rows"]) >= 0 else -1
        if kind == "temp":
            lim = float(np.nanmax(df[t].to_numpy()[tr])) + rule["abs_margin_c"]
            on = vw & (df[t].to_numpy()[widx] > lim)
            k = run_onset(on, None, rule["abs_rows"])
            out["abs_limit_c"] = round(lim, 1)
            out["abs"] = int(widx[k]) if k >= 0 else -1
            if out["abs"] >= 0 and (out["alarm"] < 0 or out["abs"] < out["alarm"]):
                out["alarm"] = out["abs"]
                out["alarm_by"] = "absolute limit"
        out["peak_z"] = round(float(np.nanmax(zw)), 2) if np.isfinite(zw).any() else None
        out["peak_resid"] = round(float(np.nanmax(resid[widx] if kind == "temp" else np.abs(resid[widx]))), 2) if len(widx) else None
        for lvl in ("alert", "alarm"):  # latched duration (handoff 0.13)
            if out[lvl] >= 0:
                end = latched_span(zw, vw, int(np.searchsorted(widx, out[lvl])), rule)
                out[f"{lvl}_days"] = round((df["time_stamp"].iloc[widx[end]] - df["time_stamp"].iloc[out[lvl]]).total_seconds() / 86400, 1)
        per_target[t] = out
        if keep_series:
            out["_pred"], out["_sigma"] = pred, sigma

    def first(level):
        best = None
        for t, o in per_target.items():
            if o[level] >= 0 and (best is None or o[level] < per_target[best][level]):
                best = t
        return best

    ts = df["time_stamp"]
    end_time = ts[ids <= end_id].iloc[-1]
    res = {"farm": farm, "event_id": int(event_id), "asset_id": int(df["asset_id"].iloc[0]),
           "label": label, "description": str(ei_row.get("event_description", "") or ""),
           "train_start": str(ts[is_train].iloc[0]), "pred_start": str(ts[pred_rows].iloc[0]) if pred_rows.any() else None,
           "event_start": str(ts[ids == start_id].iloc[0]) if start_id is not None and (ids == start_id).any() else None,
           "event_end": str(end_time) if label == "anomaly" else None,
           "n_targets": len(per_target), "targets": {k: {kk: vv for kk, vv in v.items() if not kk.startswith("_")} for k, v in per_target.items()}}
    for lvl in ("alert", "alarm"):
        t = first(lvl)
        if t is None:
            res[lvl] = None
            continue
        i = per_target[t][lvl]
        res[lvl] = {"time": str(ts.iloc[i]), "sensor": per_target[t]["label"], "component": per_target[t]["component"],
                    "lead_days_to_end": round((end_time - ts.iloc[i]).total_seconds() / 86400, 1) if label == "anomaly" else None,
                    "before_event_start": bool(start_id is not None and ids[i] < start_id)}
    if keep_series:
        res["_df"], res["_per_target"] = df, per_target
    return res


def run_farm(farm: str, rule: dict, events: list[int] | None = None) -> list[dict]:
    ei = event_info(farm)
    if events is None:
        events = [int(e) for e in ei["event_id"]]
        if "only_events" in FARMS[farm]:
            events = [e for e in events if e in FARMS[farm]["only_events"]]
    out = []
    for e in events:
        row = ei[ei["event_id"] == e]
        if row.empty:
            continue
        t0 = time.time()
        r = analyse(farm, e, rule, row.iloc[0])
        if r is None:
            print(f"  {farm}{e}: no file, skipped")
            continue
        r["role"] = role_of(farm, e, r["label"])
        a = r["alert"]["time"] if r["alert"] else "-"
        b = r["alarm"]["time"] if r["alarm"] else "-"
        print(f"  {farm}{e:>3} {r['role']:<8} {r['label']:<8} alert {a:<20} alarm {b:<20} ({time.time()-t0:.0f}s) {r['description'][:40]}")
        out.append(r)
    return out


def role_of(farm, e, label):
    f = FARMS[farm]
    if e in f["faults"]:
        return "fault"
    if label == "normal":
        return "normal"
    return "contrast"


def tally(rows: list[dict], farm_groups: dict) -> dict:
    faults, seen = [], {}
    for r in rows:
        if r["role"] != "fault":
            continue
        g = farm_groups.get((r["farm"], r["event_id"]), f"{r['farm']}{r['event_id']}")
        seen.setdefault(g, []).append(r)
    out = {}
    for lvl in ("alert", "alarm"):
        caught, missed, leads = [], [], []
        for g, rs in seen.items():
            hits = [r for r in rs if r[lvl]]
            if hits:
                caught.append(g)
                leads.append(max(r[lvl]["lead_days_to_end"] for r in hits))
            else:
                missed.append(g)
        normals = [r for r in rows if r["role"] == "normal"]
        contrast = [r for r in rows if r["role"] == "contrast"]
        out[lvl] = {"faults_total": len(seen), "caught": len(caught), "caught_ids": caught, "missed_ids": missed,
                    "mean_lead_days_to_end": round(float(np.mean(leads)), 1) if leads else None,
                    "normal_total": len(normals), "false_alarms": sum(1 for r in normals if r[lvl]),
                    "false_alarm_ids": [f"{r['farm']}{r['event_id']}" for r in normals if r[lvl]],
                    "contrast_total": len(contrast), "contrast_alarms": sum(1 for r in contrast if r[lvl])}
    return out


def groups() -> dict:
    return {(fa, e): g for fa, f in FARMS.items() for e, g in f["groups"].items()}


def setup_farm_c():
    """Farm C sensor map, chosen by description from feature_description.csv (handoff 0.6)."""
    if dataset_path("C", 12) is None:
        return False
    FARMS["C"]["inputs"] = {"ambient": "sensor_7_avg", "wind": "wind_speed_236_avg",
                            "power": "power_6_avg", "rpm": "sensor_144_avg"}
    FARMS["C"]["targets"] = {
        "sensor_94_avg": ("Gearbox oil level", "level", "Gear oil system"),
        "sensor_117_avg": ("Gearbox oil pressure input 1", "level", "Gear oil system"),
        "sensor_118_avg": ("Gearbox oil pressure input 2", "level", "Gear oil system"),
        "sensor_87_avg": ("Gear oil pump A motor current", "level", "Gear oil system"),
        "sensor_88_avg": ("Gear oil pump B motor current", "level", "Gear oil system"),
        "sensor_89_avg": ("Gear oil pump C motor current", "level", "Gear oil system"),
        "sensor_187_avg": ("Gearbox oil temperature 2", "temp", "Gear oil"),
        "sensor_189_avg": ("Gearbox oil inlet temperature 1", "temp", "Gear oil"),
        "sensor_152_avg": ("Planetary bearing A2 temperature", "temp", "Gearbox bearing"),
        "sensor_159_avg": ("Planetary bearing A1 temperature", "temp", "Gearbox bearing"),
    }
    return True


CASE_EVENTS = [51, 10, 0, 40, 38]  # farm A case studies shown on the map
DEFAULT_TARGET = {"Gearbox bearing": "sensor_11_avg", "Gearbox": "sensor_11_avg",
                  "Generator bearing": "sensor_13_avg", None: "sensor_11_avg"}


def event_row(r: dict, set_name: str) -> dict:
    f = FARMS[r["farm"]]
    g = f["groups"].get(r["event_id"])
    return {"key": f"{r['farm']}{r['event_id']}", "farm": r["farm"], "eventId": r["event_id"], "assetId": r["asset_id"],
            "set": set_name, "role": r["role"], "group": g,
            "component": f["faults"].get(r["event_id"]) or ("Normal period" if r["role"] == "normal" else "Other fault"),
            "description": r["description"] if r["description"] != "nan" else "",
            "targets": r["n_targets"],
            "alert": r["alert"], "alarm": r["alarm"]}


def export():
    cfg = json.loads(CFG.read_text())
    rule = cfg["rule"]
    a = json.loads((WORK / "farm_a.json").read_text())
    b = json.loads((WORK / "blind.json").read_text()) if (WORK / "blind.json").exists() else []
    farms_blind = sorted({r["farm"] for r in b})
    results = {
        "generatedAt": time.strftime("%Y-%m-%d %H:%M"), "model": cfg["model"], "rule": rule,
        "frozenAt": cfg["frozen_at"], "tuningNote": cfg["tuning_note"], "blindFarms": farms_blind,
        "tuning": tally(a, groups()), "blind": tally(b, groups()),
        "events": [event_row(r, "tuning") for r in a] + [event_row(r, "blind test") for r in b],
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(results, indent=1))

    ei = event_info("A")
    cases = []
    for e in CASE_EVENTS:
        r = analyse("A", e, rule, ei[ei["event_id"] == e].iloc[0], keep_series=True)
        df, pt = r.pop("_df"), r.pop("_per_target")
        comp = FARMS["A"]["faults"].get(e)
        lvl = r["alarm"] or r["alert"]
        t = next((k for k, v in pt.items() if lvl and v["label"] == lvl["sensor"]), DEFAULT_TARGET.get(comp, "sensor_11_avg"))
        sig = pt[t]["_sigma"]
        s = pd.DataFrame({"t": df["time_stamp"], "m": df[t], "p": pt[t]["_pred"]}).set_index("t").resample("6h").mean()
        s = s.dropna(how="all")
        series = [{"t": i.strftime("%Y-%m-%dT%H:%M"), "m": None if pd.isna(row.m) else round(float(row.m), 1),
                   "p": None if pd.isna(row.p) else round(float(row.p), 1)} for i, row in s.iterrows()]
        last = df[df["train_test"] == "prediction"]
        win_status = last["status_type_id"].value_counts(normalize=True)
        downtime_share = float(win_status.get(3, 0) + win_status.get(4, 0))
        tg = pt[t]
        days = tg.get("alarm_days" if r["alarm"] else "alert_days")
        if lvl:
            text = (f"{lvl['sensor']} ran up to {tg['peak_resid']:.1f} °C above the model's expected value"
                    f"{f' for about {days} days' if days else ''}. "
                    f"{'Alarm' if r['alarm'] else 'Alert'} raised {lvl['time'][:16]}. "
                    f"Inspect the {lvl['component'].lower()} within 2 weeks.")
            if r["label"] == "normal":
                text += " (No fault was logged for this period, so this is a false alert.)"
        elif downtime_share > 0.9:
            text = ("No alert: the turbine was stopped (downtime) for almost the whole logged fault window, "
                    "so the temperature sensors could not show the fault before it was logged.")
        else:
            text = (f"No alert: {tg['label']} never stayed above the 2σ alert band for 6 hours "
                    f"(1-hour peak {tg['peak_z']}σ). The temperature data gave no warning of this fault.")
        cases.append({
            "id": f"a-{r['asset_id']}-{e}", "farm": "A", "assetId": r["asset_id"], "eventId": e,
            "name": f"Farm A · Turbine {r['asset_id']}", "eventLabel": r["label"],
            "eventDescription": r["description"] if r["description"] != "nan" else "Normal operation (no logged fault)",
            "component": comp, "status": "critical" if r["alarm"] else "warning" if r["alert"] else "healthy",
            "alert": r["alert"], "alarm": r["alarm"], "sensor": tg["label"], "sigma": round(sig, 2),
            "peakResidualC": tg["peak_resid"], "alertDays": tg.get("alert_days"), "alarmDays": tg.get("alarm_days"), "peakZ": tg["peak_z"], "absLimitC": tg.get("abs_limit_c"),
            "trainStart": r["train_start"], "predStart": r["pred_start"], "eventStart": r["event_start"], "eventEnd": r["event_end"],
            "downtimeShareInWindow": round(downtime_share, 2),
            "latest": {"powerNorm": round(float(last["power_30_avg"].dropna().iloc[-1]), 2) if last["power_30_avg"].notna().any() else None,
                       "windMS": round(float(last["wind_speed_3_avg"].dropna().iloc[-1]), 1) if last["wind_speed_3_avg"].notna().any() else None,
                       "tempC": round(float(last[t].dropna().iloc[-1]), 1) if last[t].notna().any() else None,
                       "operating": bool(last["status_type_id"].iloc[-1] in (0, 1, 2))},
            "operatorCard": {"text": text, "generatedBy": "template"},
            "series": series,
        })
        print(f"  case {e}: {len(series)} points, status {cases[-1]['status']}")
    (OUT / "cases.json").write_text(json.dumps(cases))
    print("wrote", OUT / "results.json", OUT / "cases.json")


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "tune"
    if mode == "export":
        return export()
    WORK.mkdir(parents=True, exist_ok=True)
    print(f"model: {MODEL_NAME}")
    if mode == "tune":
        rule = json.loads(CFG.read_text())["rule"] if CFG.exists() else DEFAULT_RULE
        rows = run_farm("A", rule)
        (WORK / "farm_a.json").write_text(json.dumps(rows, default=str, indent=1))
        print(json.dumps(tally(rows, groups()), indent=1))
    elif mode == "freeze":
        CFG.write_text(json.dumps({"frozen_at": time.strftime("%Y-%m-%d %H:%M %Z"), "model": MODEL_NAME,
                                   "tuned_on": "CARE farm A only", "rule": DEFAULT_RULE,
                                   "farm_maps": {k: {"inputs": v["inputs"], "targets": {t: list(x) for t, x in v["targets"].items()}}
                                                 for k, v in FARMS.items() if k != "C"}}, indent=1))
        print(f"wrote {CFG}")
    elif mode == "blind":
        rule = json.loads(CFG.read_text())["rule"]
        rows = run_farm("B", rule)
        if setup_farm_c():
            print("farm C inputs:", FARMS["C"]["inputs"])
            print("farm C targets:", {k: v[0] for k, v in FARMS["C"]["targets"].items()})
            rows += run_farm("C", rule)
        (WORK / "blind.json").write_text(json.dumps(rows, default=str, indent=1))
        print(json.dumps(tally(rows, groups()), indent=1))


if __name__ == "__main__":
    main()
