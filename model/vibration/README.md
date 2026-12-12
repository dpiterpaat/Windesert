# Gearbox failure detection on vibration (NREL GRC)

The team's main model for the app. It detects gearbox damage from drivetrain vibration and writes
`src/data/generated/vibration.json`, which gives the four demo turbines their status.

- **Method:** Kim, Parthasarathy, Uluyol, Foslien, Sheng & Fleming (2011), "Use of SCADA Data for Failure
  Detection in Wind Turbines", NREL/CP-5000-51653. A nonlinear PCA network (auto-associative neural
  network) trained on healthy data gives the Q (reconstruction error) and T² alarms, and a self-organising
  map gives a third alarm. 2 of 3 must agree, for 10 s in a row. Inputs are kurtosis and band ratios per
  accelerometer per second (`shape` inputs, unaffected by a sensor gain change).
- **Origin:** `gearbox_failure_detection.py` is a port of the data repo's model (branch
  `case/wind_diagnostics`, commit `7f9541d`). Only the paths differ. `check_port.py` shows that the port
  gives the same results.
- **Data:** NREL Gearbox Reliability Collaborative, 10 healthy (H1–H10) and 10 damaged (D1–D10) recordings
  of 60 s at 40 kHz, from the team's Hugging Face dataset at commit `34ebd30` (the version the data repo
  pins). **NREL data is team use only:** never commit it, or anything that reproduces it, to this public
  repo. Every output except `vibration.json` (summary numbers only) goes to the git-ignored `data/work/`.
- **Limit:** there is one healthy and one damaged gearbox, so damage cannot be separated from differences
  between the two gearboxes, their sensor mounting or test dates. The recordings were made on a test rig,
  not on the turbines in the app.

## Run

```bash
python3 -m venv model/.venv
model/.venv/bin/pip install -r model/vibration/requirements.txt
hf download Fixathon2026/fixathon-data --repo-type dataset --revision 34ebd308c1d3ca82d6ea4477e19e647ba5d01c15 \
  --include "wind_diagnostics/processed/nrel_grc_gearbox/*" --local-dir data/   # 20 CSVs, 4.8 GB

model/.venv/bin/python model/vibration/gearbox_failure_detection.py evaluate   # 5 folds, held-out recordings
model/.venv/bin/python model/vibration/check_port.py /path/to/data-repo         # compare with the original
model/.venv/bin/python model/vibration/gearbox_failure_detection.py train      # final model, all 20 recordings
model/.venv/bin/python model/vibration/turbines.py                             # app turbines -> vibration.json
```

`model/.venv/` and `data/` are the same folders as the CARE pipeline on branch
`jacobgrimelton/model-pipeline` uses, so both pipelines share one environment and one data folder.

## Check against the data repo (run 12 Dec 2026)

`check_port.py` **fails its own criterion** (alarm shares within 0.02). It was set before the first run
and has not been loosened:
- Same outcome per recording: 40 of 40 file-level alarms agree, and the counts are identical (10 of 10
  damaged and 0 of 10 healthy alarm, with both input sets).
- The shares differ by up to 0.05 (healthy H1, H7, H9; blend test at 1–5 % damaged power: 0.158 vs 0.140,
  0.522 vs 0.507, 0.910 vs 0.888). The T² ratio medians differ by up to 51 %.
- Why: the code is identical apart from paths, and so are the library versions. Here the results are the
  same with 1 or 8 threads. But training is very sensitive to rounding: noise of 1e-12 (relative) in the
  inputs alone moves the T² shares by up to 0.033 and the T² medians by 35–90 %, with no file-level alarm
  changing. The data repo's tables were made on another machine. So the shares are only reproducible to
  a few seconds of 60; the file-level result is robust.

## The app turbines

`app_turbines.json` assigns one real recording to each demo turbine (wt-01 H1, wt-02 H5, wt-03 D4,
wt-04 D9) and fixes the status rule. Both were committed before the first run. Each recording is scored by
the cross-validation fold model that did not see it in training.

| Status | Rule |
|---|---|
| critical | fused alarm (2 of 3) for at least 10 s in a row |
| monitor | no persistent fused alarm, but Q, T² or SOFM alone for at least 10 s in a row |
| healthy | no detector in alarm for 10 s in a row |

`warning` is not used: the model gives alarm or no alarm.

Result (12 Dec 2026): wt-01 (H1) healthy, wt-02 (H5) healthy, wt-03 (D4) critical, wt-04 (D9) critical:
4 of 4 match the gearbox the recording comes from. Every detector is at 0 % or 100 % of the 60 s, so the
rounding sensitivity above does not change these statuses. The mock statuses were healthy, monitor,
warning and critical, so wt-02 moves from monitor to healthy and wt-03 from warning to critical.
