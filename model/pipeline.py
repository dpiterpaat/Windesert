"""Normal-behaviour models, alarm rule and scoring for CARE events.

Run (from model/):
    python pipeline.py A          # farm A tuning run
    python pipeline.py B C        # blind test: only after config.json has "frozen": true
    python pipeline.py C --resume # continue after a network error, skipping finished events

Per event dataset (one turbine, one logged event):
1. Fit one model per target sensor on healthy training rows (first 80% in time).
2. Residual mean and sigma come from the held-out last 20% of healthy training rows.
3. Residual z = (measured - predicted - mean) / sigma for every row.
4. Apply the two-level latching alarm rule on the prediction rows only.
5. Score against the logged event window.
Outputs (small JSON): results/<farm>_events.json and ../src/data/generated/series/<id>.json.
"""

from __future__ import annotations

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

from care import MODEL_DIR, config, read_dataset, read_event_info

RESULTS_DIR = MODEL_DIR / "results"
SERIES_DIR = MODEL_DIR.parent / "src" / "data" / "generated" / "series"
ROWS_PER_DAY = 144


# ---------- features and model ----------

def add_features(df: pd.DataFrame, inputs: dict[str, str]) -> list[str]:
    feats = []
    for role, col in inputs.items():
        df[f"x_{role}"] = df[col]
        feats.append(f"x_{role}")
    if "power" in inputs:
        p = df[inputs["power"]]
        df["x_power_1h"] = p.rolling(6, min_periods=1).mean()
        df["x_power_6h"] = p.rolling(36, min_periods=1).mean()
        feats += ["x_power_1h", "x_power_6h"]
    if "ambient_temp" in inputs:
        df["x_ambient_6h"] = df[inputs["ambient_temp"]].rolling(36, min_periods=1).mean()
        feats.append("x_ambient_6h")
    if "wind_speed" in inputs:
        df["x_wind_1h"] = df[inputs["wind_speed"]].rolling(6, min_periods=1).mean()
        feats.append("x_wind_1h")
    return feats


def fit_target(df: pd.DataFrame, feats: list[str], col: str, healthy: pd.Series, kind: str) -> dict | None:
    tcfg = config()["training"]
    rows = df.index[healthy & df[col].notna()]
    if len(rows) < tcfg["min_training_rows"] or df.loc[rows, col].nunique() < 3:
        return None
    cut = int(len(rows) * (1 - tcfg["validation_fraction"]))
    fit_rows, val_rows = rows[:cut], rows[cut:]
    model = HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05, random_state=0)
    model.fit(df.loc[fit_rows, feats], df.loc[fit_rows, col])
    pred = model.predict(df[feats])
    resid = df[col].to_numpy() - pred
    val = resid[df.index.get_indexer(val_rows)]
    mu, sigma = float(np.nanmean(val)), float(np.nanstd(val))
    floor = 0.5 if kind == "temperature" else 0.01 * max(float(df.loc[rows, col].abs().quantile(0.99)), 1.0)
    sigma = max(sigma, floor)
    return {
        "pred": pred,
        "resid": resid - mu,
        "z": (resid - mu) / sigma,
        "mu": mu,
        "sigma": sigma,
        "train_max": float(df.loc[rows, col].max()),
        "n_fit": len(fit_rows),
        "n_val": len(val_rows),
    }


# ---------- alarm rule ----------

def alarm_levels(z: np.ndarray, measured: np.ndarray, status: np.ndarray, direction: str,
                 kind: str, train_max: float) -> np.ndarray:
    """Two-level latching rule (handoff 0.13). Returns 0 none, 1 alert, 2 alarm per row."""
    r = config()["alarm_rule"]
    valid_status = set(r["valid_status_ids"])
    e = np.abs(z) if direction == "both" else z
    lim = train_max + r["absolute_limit_margin_c"] if kind == "temperature" else np.inf
    level = 0
    run2 = run3 = calm = run_abs = 0
    out = np.zeros(len(z), dtype=np.int8)
    for i in range(len(z)):
        if status[i] not in valid_status or np.isnan(e[i]):
            run2 = run3 = calm = run_abs = 0  # break runs, keep level
            out[i] = level
            continue
        run2 = run2 + 1 if e[i] > r["alert"]["z"] else 0
        run3 = run3 + 1 if e[i] > r["alarm"]["z"] else 0
        calm = calm + 1 if e[i] < r["clear"]["z"] else 0
        run_abs = run_abs + 1 if measured[i] > lim else 0
        if run3 >= r["alarm"]["rows"] or run_abs >= r["absolute_limit_rows"]:
            level = 2
        elif run2 >= r["alert"]["rows"]:
            level = max(level, 1)
        if level and calm >= r["clear"]["rows"]:
            level = 0
        out[i] = level
    return out


# ---------- one event ----------

def run_event(farm: str, ev: pd.Series) -> tuple[dict, dict]:
    cfg = config()
    s = cfg["sensors"][farm]
    event_id = int(ev["event_id"])
    excluded = set(s.get("exclude", {}).get(str(event_id), []))
    targets = {n: t for n, t in s["targets"].items() if t["column"] not in excluded}
    cols = list(s["inputs"].values()) + [t["column"] for t in targets.values()]
    df = read_dataset(farm, event_id, cols)

    for col, values in s.get("sentinels", {}).items():
        if col in df:
            df.loc[df[col].isin(values), col] = np.nan

    feats = add_features(df, s["inputs"])
    status = df["status_type_id"].to_numpy()
    healthy = (df["train_test"] == "train") & df["status_type_id"].isin(cfg["training"]["normal_status_ids"]) \
        & df[feats].notna().all(axis=1)
    pred_mask = (df["train_test"] == "prediction").to_numpy()

    per_target = {}
    levels = []
    for name, t in targets.items():
        fit = fit_target(df, feats, t["column"], healthy, t["kind"])
        if fit is None:
            continue
        lv = np.zeros(len(df), dtype=np.int8)
        lv[pred_mask] = alarm_levels(fit["z"][pred_mask], df[t["column"]].to_numpy()[pred_mask],
                                     status[pred_mask], t["direction"], t["kind"], fit["train_max"])
        fit["level"] = lv
        per_target[name] = fit
        levels.append(lv)

    level = np.max(levels, axis=0) if levels else np.zeros(len(df), dtype=np.int8)
    ts = df["time_stamp"]
    pred_start = ts[pred_mask].min()
    ev_start, ev_end = pd.Timestamp(ev["event_start"]), pd.Timestamp(ev["event_end"])

    def first(threshold: int) -> dict | None:
        idx = np.flatnonzero(pred_mask & (level >= threshold))
        if not len(idx):
            return None
        i = idx[0]
        who = [n for n, f in per_target.items() if f["level"][i] >= threshold]
        lead = (ev_end - ts[i]).total_seconds() / 86400
        return {
            "time": ts[i].isoformat(),
            "sensors": who,
            "component": targets[who[0]]["component"],
            "lead_days_before_event_end": round(lead, 2),
            "before_event_start": bool(ts[i] < ev_start),
            "within_event_window": bool(ts[i] <= ev_end),
        }

    alert, alarm = first(1), first(2)
    pw = pred_mask
    peak_name, peak = None, 0.0
    for n, f in per_target.items():
        if f["level"][pw].max() >= 1:
            v = float(np.nanmax(np.abs(f["resid"][pw] if targets[n]["direction"] == "both" else f["resid"][pw])))
            if v > peak:
                peak_name, peak = n, v

    summary = {
        "id": f"{farm.lower()}-{int(ev['asset_id'])}-{event_id}",
        "farm": farm,
        "asset_id": int(ev["asset_id"]),
        "event_id": event_id,
        "event_label": ev["event_label"],
        "event_description": None if pd.isna(ev["event_description"]) else str(ev["event_description"]),
        "event_start": ev_start.isoformat(),
        "event_end": ev_end.isoformat(),
        "data_start": ts.min().isoformat(),
        "data_end": ts.max().isoformat(),
        "prediction_start": pred_start.isoformat(),
        "prediction_days": round(int(pred_mask.sum()) / ROWS_PER_DAY, 1),
        "targets_modelled": list(per_target),
        "targets_skipped": [n for n in targets if n not in per_target],
        "first_alert": alert,
        "first_alarm": alarm,
        "alert_days": round(int((level[pw] >= 1).sum()) / ROWS_PER_DAY, 2),
        "alarm_days": round(int((level[pw] >= 2).sum()) / ROWS_PER_DAY, 2),
        "level_at_end": int(level[-1]),
        "peak_residual": None if peak_name is None else {
            "sensor": peak_name, "column": targets[peak_name]["column"], "value": round(peak, 2),
            "unit": "C" if targets[peak_name]["kind"] == "temperature" else "signal units",
        },
        "model_fit": {n: {"sigma": round(f["sigma"], 3), "n_fit": f["n_fit"], "n_val": f["n_val"]}
                      for n, f in per_target.items()},
    }
    series = build_series(df, ts, per_target, targets, level, pred_mask, summary)
    return summary, series


def build_series(df, ts, per_target, targets, level, pred_mask, summary) -> dict:
    """Small display data: hourly chart for one sensor around the test window, daily max z over all data."""
    if not per_target:
        return {"id": summary["id"]}
    main = (summary["first_alert"] or {}).get("sensors", [None])[0] or next(iter(per_target))
    f = per_target[main]
    frame = pd.DataFrame({
        "t": ts, "measured": df[targets[main]["column"]], "predicted": f["pred"] + f["mu"], "level": level,
    })
    start = pd.Timestamp(summary["prediction_start"]) - pd.Timedelta(days=30)
    hourly = frame[frame["t"] >= start].set_index("t").resample("1h").agg(
        {"measured": "mean", "predicted": "mean", "level": "max"}).dropna(subset=["predicted"])
    zmax = pd.DataFrame({n: (np.abs(p["z"]) if targets[n]["direction"] == "both" else p["z"])
                         for n, p in per_target.items()}).max(axis=1)
    daily = pd.Series(zmax.to_numpy(), index=ts).resample("1D").median().dropna()
    return {
        "id": summary["id"],
        "sensor": main,
        "column": targets[main]["column"],
        "component": targets[main]["component"],
        "unit": "C" if targets[main]["kind"] == "temperature" else "signal units",
        "sigma": round(f["sigma"], 3),
        "hourly": [[t.strftime("%Y-%m-%dT%H:%M"), round(r.measured, 2) if pd.notna(r.measured) else None,
                    round(r.predicted, 2), int(r.level)] for t, r in hourly.iterrows()],
        "daily_max_z": [[t.strftime("%Y-%m-%d"), round(float(v), 2)] for t, v in daily.items()],
    }


# ---------- scoring ----------

def score(summaries: list[dict], farm: str) -> dict:
    cfg = config()
    ev_cfg = cfg["events"][farm]
    by_id = {s["event_id"]: s for s in summaries}
    merged = {i: g for g in cfg["scoring"]["merge_events"] for i in g}

    if farm == "A":
        fault_ids, normal_ids, contrast_ids = ev_cfg["tuning_faults"], ev_cfg["tuning_normals"], ev_cfg["contrast"]
    else:
        fault_ids = ev_cfg["blind_faults"]
        labels = {s["event_id"]: s["event_label"] for s in summaries}
        normal_ids = ev_cfg["blind_normals"] if isinstance(ev_cfg["blind_normals"], list) else \
            [i for i, l in labels.items() if l == "normal"]
        contrast_ids = ev_cfg["contrast"] if isinstance(ev_cfg["contrast"], list) else \
            [i for i, l in labels.items() if l == "anomaly" and i not in fault_ids]

    def level_result(key: str) -> dict:
        faults, seen = [], set()
        for i in fault_ids:
            if i in seen or i not in by_id:
                continue
            group = merged.get(i, [i])
            seen.update(group)
            hits = [by_id[g][key] for g in group if g in by_id and by_id[g][key] and by_id[g][key]["within_event_window"]]
            hit = min(hits, key=lambda h: h["time"]) if hits else None
            faults.append({"events": group, "caught": hit is not None,
                           "lead_days_before_event_end": hit["lead_days_before_event_end"] if hit else None,
                           "before_event_start": hit["before_event_start"] if hit else None,
                           "component": hit["component"] if hit else None})
        normals = [{"event": i, "false_alarm": by_id[i][key] is not None} for i in normal_ids if i in by_id]
        contrast = [{"event": i, "alarmed": by_id[i][key] is not None} for i in contrast_ids if i in by_id]
        caught = [f for f in faults if f["caught"]]
        return {
            "faults_caught": len(caught), "faults_total": len(faults),
            "mean_lead_days": round(float(np.mean([f["lead_days_before_event_end"] for f in caught])), 1) if caught else None,
            "caught_before_event_start": sum(bool(f["before_event_start"]) for f in caught),
            "false_alarms": sum(n["false_alarm"] for n in normals), "normal_periods": len(normals),
            "contrast_alarmed": sum(c["alarmed"] for c in contrast), "contrast_total": len(contrast),
            "faults": faults, "normals": normals, "contrast": contrast,
        }

    return {"alert": level_result("first_alert"), "alarm": level_result("first_alarm")}


# ---------- main ----------

def run_farm(farm: str, resume: bool = False) -> dict:
    cfg = config()
    if farm != "A" and not cfg["frozen"]:
        raise SystemExit("Freeze config.json (frozen: true, committed) before running farm B or C.")
    events = read_event_info(farm)
    ev_cfg = cfg["events"][farm]
    if farm == "A":
        wanted = set(ev_cfg["tuning_faults"] + ev_cfg["tuning_normals"] + ev_cfg["contrast"])
        events = events[events["event_id"].isin(wanted)]
    SERIES_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    summaries = []
    done: set[int] = set()
    if resume and (RESULTS_DIR / f"{farm.lower()}_events.json").exists():
        summaries = json.loads((RESULTS_DIR / f"{farm.lower()}_events.json").read_text())["events"]
        done = {e["event_id"] for e in summaries}
        print(f"  resuming: {len(done)} events already done")
    # Blind-test faults and same-turbine normals first, so partial runs are useful.
    first = set(ev_cfg.get("blind_faults", [])) | {36, 41, 54, 88, 16, 18} if farm == "C" else set()
    events = events.assign(_order=~events["event_id"].isin(first)).sort_values(["_order", "event_id"])
    for _, ev in events.iterrows():
        if int(ev["event_id"]) in done:
            continue
        t0 = time.time()
        summary, series = run_event(farm, ev)
        summaries.append(summary)
        (SERIES_DIR / f"{summary['id']}.json").write_text(json.dumps(series, separators=(",", ":")))
        a = summary["first_alert"]
        print(f"  {farm} {summary['event_id']:>3} {summary['event_label']:7s} "
              f"alert={'-' if not a else a['time'][:16] + ' ' + a['component']:40s} "
              f"alarm={'-' if not summary['first_alarm'] else summary['first_alarm']['time'][:16]} "
              f"({time.time() - t0:.0f}s)", flush=True)
        write_result(farm, cfg, summaries)
    return write_result(farm, cfg, summaries)


def write_result(farm: str, cfg: dict, summaries: list[dict]) -> dict:
    result = {
        "farm": farm,
        "role": "tuning" if farm == "A" else "blind test",
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "config_frozen": cfg["frozen"],
        "score": score(summaries, farm),
        "events": summaries,
    }
    (RESULTS_DIR / f"{farm.lower()}_events.json").write_text(json.dumps(result, indent=1))
    return result


def print_score(result: dict) -> None:
    for lvl in ("alert", "alarm"):
        s = result["score"][lvl]
        print(f"[{result['farm']} {lvl}] caught {s['faults_caught']} of {s['faults_total']} faults, "
              f"mean lead {s['mean_lead_days']} days before event_end "
              f"({s['caught_before_event_start']} before event_start); "
              f"false alarms {s['false_alarms']} of {s['normal_periods']} normal periods; "
              f"contrast {s['contrast_alarmed']} of {s['contrast_total']}")


if __name__ == "__main__":
    args = sys.argv[1:]
    resume = "--resume" in args
    for farm in [a for a in args if a != "--resume"] or ["A"]:
        print_score(run_farm(farm, resume=resume))
