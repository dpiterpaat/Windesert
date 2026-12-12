"""Read CARE to Compare files straight from the private Hugging Face dataset.

Files are streamed over hf:// paths into memory; nothing is written to disk.
The dataset id comes from the env var named in config.json (never commit it).
Authentication uses the token stored by `hf auth login`.
"""

from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path

import pandas as pd
from huggingface_hub import HfFileSystem

MODEL_DIR = Path(__file__).resolve().parent
CONFIG_PATH = MODEL_DIR / "config.json"


@lru_cache(maxsize=1)
def config() -> dict:
    return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))


def repo_id() -> str:
    env = config()["dataset"]["repo_id_env"]
    value = os.environ.get(env)
    if not value:
        raise SystemExit(f"Set {env} to the team's Hugging Face dataset id (see model/README.md).")
    return value


@lru_cache(maxsize=1)
def fs() -> HfFileSystem:
    return HfFileSystem()


def hf_path(farm: str, relative: str) -> str:
    base = config()["dataset"]["farm_paths"][farm]
    return f"datasets/{repo_id()}/{base}/{relative}"


def _sep() -> str:
    return config()["dataset"]["csv_sep"]


def read_event_info(farm: str) -> pd.DataFrame:
    with fs().open(hf_path(farm, "event_info.csv"), "rb") as f:
        df = pd.read_csv(f, sep=_sep())
    # Farm A names the column "asset", farm B/C "asset_id".
    return df.rename(columns={"asset": "asset_id"})


def read_feature_description(farm: str) -> pd.DataFrame:
    enc = config()["dataset"]["feature_description_encoding"]
    with fs().open(hf_path(farm, "feature_description.csv"), "rb") as f:
        return pd.read_csv(f, sep=_sep(), encoding=enc)


def read_columns(farm: str, event_id: int) -> list[str]:
    """Header of one dataset, reading only its first line."""
    with fs().open(hf_path(farm, f"datasets/{event_id}.csv"), "rb", block_size=2**16) as f:
        header = f.readline().decode("utf-8").strip()
    return header.split(_sep())


def read_dataset(farm: str, event_id: int, columns: list[str] | None = None) -> pd.DataFrame:
    """One turbine/event dataset. Pass columns to keep memory low (the whole file is still streamed)."""
    meta = ["time_stamp", "asset_id", "id", "train_test", "status_type_id"]
    usecols = None if columns is None else list(dict.fromkeys(meta + columns))
    with fs().open(hf_path(farm, f"datasets/{event_id}.csv"), "rb") as f:
        df = pd.read_csv(f, sep=_sep(), usecols=usecols)
    df["time_stamp"] = pd.to_datetime(df["time_stamp"])
    return df.sort_values("time_stamp").reset_index(drop=True)


def farm_columns(farm: str) -> dict[str, str]:
    """role -> column for the inputs and targets of one farm in config.json."""
    s = config()["sensors"][farm]
    cols = dict(s.get("inputs", {}))
    cols.update({name: t["column"] for name, t in s.get("targets", {}).items()})
    return cols
