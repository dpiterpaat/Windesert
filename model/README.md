# Model pipeline

Normal-behaviour model per turbine and sensor (LightGBM), with the two-level alarm rule from the handoff (0.13).
It writes `src/data/generated/results.json` and `cases.json`, which the dashboard imports.

```bash
python3 -m venv model/.venv && model/.venv/bin/pip install -r model/requirements.txt
hf download Fixathon2026/fixathon-data --repo-type dataset --include "wind_diagnostics/raw/care_edp_farm_a/*" --local-dir data/
# also care_farm_b/* and care_farm_c event_info.csv, feature_description.csv, datasets/{12,39,49,36,54,41,88}.csv
model/.venv/bin/python model/pipeline.py tune     # farm A only
model/.venv/bin/python model/pipeline.py freeze   # writes model/frozen_config.json (done once, before blind)
model/.venv/bin/python model/pipeline.py blind    # farms B and C with the frozen rule
model/.venv/bin/python model/pipeline.py export   # JSON for the frontend
```

- Raw data goes in `data/` (git-ignored). Never commit it. CARE to Compare is CC BY-SA 4.0.
- macOS: LightGBM needs libomp. The pipeline uses the copy bundled in scikit-learn (no Homebrew needed).
- Results as of the frozen run are described in `model/frozen_config.json` (`tuning_note`) and shown in the app.
