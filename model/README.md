# Windesert model pipeline

Offline Python pipeline that turns the CARE to Compare wind farm data into small JSON files the dashboard reads.
The plan, rules and data notes are in `docs/HANDOFF.md` (R1 to R8). Read it first.

What it does:
1. Reads CARE farm A, B and C CSVs **directly from the team's private Hugging Face dataset** over `hf://` paths.
   The data is streamed into memory and never saved to disk.
2. Trains one normal-behaviour model per dataset on healthy training rows (power, wind, rotor speed, ambient
   temperature in; bearing, gear oil and oil system signals out).
3. Applies the two-level alarm rule in `config.json` (alert 2σ for 6 h, alarm 3σ for 24 h, absolute limit, latching).
4. Tunes on farm A only, freezes the rule, then runs the blind test on farms B and C once.
5. Writes small JSON to `src/data/generated/`.

## Data rules (this repo is public)

- Never commit raw data, downloads or notebooks with data in them. `/data/` and `.venv/` are git-ignored.
- Never put the Hugging Face dataset id or a token in this repo. The id comes from an env var; the token from `hf auth login`.
- NREL GRC data is team use only: never in this repo, the Vercel demo or any public link.
- CARE data is CC BY-SA 4.0: the generated JSON is share-alike, and the app shows an attribution line.

## Setup (once)

```bash
# 1. Python 3.12 virtual environment (uv is installed on this Mac)
uv venv --python 3.12 .venv
source .venv/bin/activate
uv pip install -r model/requirements.txt

# 2. Log in to Hugging Face (opens a prompt for your own token; your account needs access to the team dataset)
hf auth login

# 3. Tell the pipeline which dataset to read (name is in the team chat; do not commit it)
export WINDESERT_HF_DATASET="<org>/<dataset>"
```

## Run

```bash
cd model
python check_data.py        # checks config.json against the real files (farms A, B, C)
```

Steps, one PR each where possible:

1. Scaffold: this folder, `config.json`, `.gitignore` entries. **(done)**
2. Loader: stream from Hugging Face, check the columns against `config.json`, fill in farm C sensors. **(done)**
3. Model and alarm rule on farm A, tuning results.
4. Freeze the config, run the blind test on farms B and C, write the results file.
5. Dashboard reads `src/data/generated/*.json` instead of the mock data.

## Files

| File | What |
|---|---|
| `config.json` | Sensors per farm, event lists, alarm rule, scoring. Set `frozen: true` before farm B or C is run. |
| `care.py` | Streams CARE files from Hugging Face (`read_event_info`, `read_feature_description`, `read_dataset`). |
| `check_data.py` | Checks every event id and sensor in `config.json` against the real files. |
| `requirements.txt` | Python dependencies (free, open source). |
