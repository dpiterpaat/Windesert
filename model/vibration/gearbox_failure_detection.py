"""Gearbox failure detection on the NREL GRC vibration data: nonlinear PCA + self-organising map.

Method: Kim, Parthasarathy, Uluyol, Foslien, Sheng & Fleming (2011), "Use of SCADA Data for Failure
Detection in Wind Turbines", NREL/CP-5000-51653:
  1. AANN (auto-associative neural network = nonlinear PCA) trained on healthy data only.
     Q = reconstruction error, T2 = Hotelling statistic of the bottleneck scores.
     Alarm when Q > mean + 6 sigma or T2 > mean + 3 sigma of healthy data.
  2. SOFM (self-organising feature map, 28 clusters) trained on healthy + damaged data. Clusters that
     attract only damaged samples are mapped to "fault".
  3. The three alarms are fused. The paper proposes fusion without giving a rule; here: 2 of 3, and
     a file-level alarm needs PERSIST_S consecutive seconds.

What had to differ from the paper, and why:
  - The paper uses power, HSS torque and HSS speed at 1 Hz. Here the healthy files have no torque, and
    both gearboxes ran at one condition (1800 rpm, 50 % power), so those inputs carry no information.
    The inputs are vibration features per 1 s window instead (the same 1 Hz rate).
  - Like the paper, two input sets are compared:
      level: log RMS in three bands per channel (depends on sensor gain and mounting)
      shape: kurtosis and band ratios per channel (unaffected by a pure gain change)
  - AN9 is excluded: in all healthy files it is low-pass filtered above ~2 kHz (noise floor about
    100 x lower than in the damaged files). That is an instrumentation difference, not damage.
  - Thresholds come from healthy files that were not used to fit the network.

LIMIT: one healthy and one damaged gearbox. The gearbox itself, its sensor mounting and the test date
are fully confounded with damage, so the scores below cannot prove detection on another gearbox.

Run from the repo root (see model/vibration/README.md):
  model/.venv/bin/python model/vibration/gearbox_failure_detection.py evaluate
  model/.venv/bin/python model/vibration/gearbox_failure_detection.py train
  model/.venv/bin/python model/vibration/gearbox_failure_detection.py predict path/to/file.csv

Ported from the team's data repo (branch case/wind_diagnostics, commit 7f9541d,
cases/wind_diagnostics/scripts/model/gearbox_failure_detection.py). Only the paths below differ: the
method, features, thresholds and seed are unchanged, and check_port.py compares the results with the
data repo's tables. Every output is derived from NREL data (team use only), so all of it goes to the
git-ignored data/work/vibration/, never into this public repo.
"""
import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow.csv as pacsv
from scipy.optimize import minimize
from scipy.stats import kurtosis

ROOT = Path(__file__).resolve().parents[2]
# Same layout as the Hugging Face dataset (hf download ... --local-dir data/), as model/pipeline.py on
# branch jacobgrimelton/model-pipeline uses.
DATA = ROOT / "data" / "wind_diagnostics" / "processed" / "nrel_grc_gearbox"
WORK = ROOT / "data" / "work" / "vibration"
CACHE = WORK / "nrel_grc_features.parquet"
MODEL = WORK / "gearbox_failure_detection.npz"
TABLES, FIGURES = WORK / "tables", WORK / "figures"

FS = 40_000
CHANNELS = ["AN3", "AN4", "AN5", "AN6", "AN7", "AN8", "AN10"]  # AN9 excluded, see above
BANDS = [(100, 1000), (1000, 4000), (4000, 8000)]  # Hz
SETS = {
    "level": [f"{c}_{k}" for c in CHANNELS for k in ("b0", "b1", "b2")],
    "shape": [f"{c}_{k}" for c in CHANNELS for k in ("kurt", "r1", "r2")],
}
PERSIST_S = 10
SEED = 0


# ---------------------------------------------------------------- features

def window_features(x):
    """x: (channels, samples) -> one row of features per full 1 s window."""
    n = x.shape[1] // FS
    w = x[:, : n * FS].reshape(len(CHANNELS), n, FS)
    w = w - w.mean(axis=2, keepdims=True)
    power = np.abs(np.fft.rfft(w, axis=2)) ** 2 * 2 / FS**2  # 1 Hz bins, sums to variance
    out = {}
    for i, c in enumerate(CHANNELS):
        b = [0.5 * np.log10(power[i][:, lo:hi].sum(axis=1)) for lo, hi in BANDS]
        out |= {f"{c}_b{k}": v for k, v in enumerate(b)}
        out[f"{c}_kurt"] = kurtosis(w[i], axis=1, fisher=False)
        out[f"{c}_r1"], out[f"{c}_r2"] = b[1] - b[0], b[2] - b[0]
    return pd.DataFrame(out)


def read_signals(path):
    t = pacsv.read_csv(path, convert_options=pacsv.ConvertOptions(include_columns=CHANNELS))
    return np.array([t[c].to_numpy() for c in CHANNELS], dtype=np.float64)


def load_features(rebuild=False):
    if CACHE.exists() and not rebuild:
        return pd.read_parquet(CACHE)
    parts = []
    for name in [f"{g}{i}" for g in "HD" for i in range(1, 11)]:
        f = window_features(read_signals(DATA / f"{name}.csv"))
        f.insert(0, "file", name)
        f.insert(1, "second", range(len(f)))
        parts.append(f)
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    df = pd.concat(parts, ignore_index=True)
    df.to_parquet(CACHE)
    return df


# ---------------------------------------------------------------- models

class AANN:
    """Input - mapping (tanh) - bottleneck (tanh) - de-mapping (tanh) - linear output."""

    def __init__(self, hidden=10, bottleneck=3, l2=1e-3):
        self.hidden, self.bottleneck, self.l2 = hidden, bottleneck, l2

    def _unpack(self, theta):
        out, i = [], 0
        for a, b in zip(self.sizes, self.sizes[1:]):
            out.append((theta[i:i + a * b].reshape(a, b), theta[i + a * b:i + a * b + b]))
            i += a * b + b
        return out

    def _forward(self, theta, z):
        acts = [z]
        for k, (w, b) in enumerate(self._unpack(theta)):
            s = acts[-1] @ w + b
            acts.append(s if k == 3 else np.tanh(s))
        return acts

    def _loss(self, theta, z):
        acts, layers = self._forward(theta, z), self._unpack(theta)
        err = acts[-1] - z
        loss = (err**2).sum() / len(z) + self.l2 * sum((w**2).sum() for w, _ in layers)
        delta, grads = 2 * err / len(z), []
        for k in range(3, -1, -1):
            w, _ = layers[k]
            grads.append(np.r_[(acts[k].T @ delta + 2 * self.l2 * w).ravel(), delta.sum(axis=0)])
            if k:
                delta = (delta @ w.T) * (1 - acts[k] ** 2)
        return loss, np.concatenate(grads[::-1])

    def fit(self, x):
        self.mean, self.std = x.mean(axis=0), x.std(axis=0)
        z, d = (x - self.mean) / self.std, x.shape[1]
        self.sizes = [d, self.hidden, self.bottleneck, self.hidden, d]
        rng = np.random.default_rng(SEED)
        init = np.concatenate([np.r_[rng.normal(0, a**-0.5, a * b), np.zeros(b)]
                               for a, b in zip(self.sizes, self.sizes[1:])])
        self.theta = minimize(self._loss, init, args=(z,), jac=True, method="L-BFGS-B",
                              options={"maxiter": 1500}).x
        t = self._forward(self.theta, z)[2]
        self.t_mean, self.t_prec = t.mean(axis=0), np.linalg.pinv(np.cov(t.T))
        return self

    def statistics(self, x):
        """Return Q, T2 and the squared residual per input."""
        z = (x - self.mean) / self.std
        acts = self._forward(self.theta, z)
        res, t = (acts[-1] - z) ** 2, acts[2] - self.t_mean
        return res.sum(axis=1), np.einsum("ij,jk,ik->i", t, self.t_prec, t), res


class SOFM:
    """4 x 7 map = 28 clusters, as in the paper."""

    def __init__(self, rows=4, cols=7, epochs=40):
        self.grid = np.array([(r, c) for r in range(rows) for c in range(cols)], float)
        self.epochs = epochs

    def winner(self, x):
        z = (x - self.mean) / self.std
        return ((z[:, None] - self.weights[None]) ** 2).sum(axis=2).argmin(axis=1)

    def fit(self, x, is_fault):
        self.mean, self.std = x.mean(axis=0), x.std(axis=0)
        z, rng = (x - self.mean) / self.std, np.random.default_rng(SEED)
        self.weights = z[rng.choice(len(z), len(self.grid), replace=False)].copy()
        grid_d2 = ((self.grid[:, None] - self.grid[None]) ** 2).sum(axis=2)
        steps, step = self.epochs * len(z), 0
        for _ in range(self.epochs):
            for i in rng.permutation(len(z)):
                frac = step / steps
                win = ((z[i] - self.weights) ** 2).sum(axis=1).argmin()
                h = np.exp(-grid_d2[win] / (2 * (3.0 * (1 - frac) + 0.5 * frac) ** 2))
                self.weights += (0.5 * (1 - frac) + 0.01) * h[:, None] * (z[i] - self.weights)
                step += 1
        # Fault cluster = attracts only damaged samples. Empty clusters copy their nearest labelled one.
        win = self.winner(x)
        healthy = np.bincount(win[~is_fault], minlength=len(self.grid))
        fault = np.bincount(win[is_fault], minlength=len(self.grid))
        label, used = (healthy == 0) & (fault > 0), np.flatnonzero(healthy + fault)
        for k in np.flatnonzero(healthy + fault == 0):
            label[k] = label[used[((self.weights[used] - self.weights[k]) ** 2).sum(axis=1).argmin()]]
        self.fault_cluster = label
        return self

    def alarm(self, x):
        return self.fault_cluster[self.winner(x)]


class Detector:
    """AANN + SOFM on one input set, with fused alarm."""

    def __init__(self, inputs):
        self.inputs = inputs

    def fit(self, healthy, calibration, damaged):
        h, c, d = (f[self.inputs].to_numpy() for f in (healthy, calibration, damaged))
        # Bottleneck size: lowest reconstruction error on the healthy calibration files.
        nets = [AANN(bottleneck=k).fit(h) for k in (2, 3, 4, 6)]
        self.aann = min(nets, key=lambda m: m.statistics(c)[0].mean())
        q, t2, _ = self.aann.statistics(c)
        self.q_lim, self.t2_lim = q.mean() + 6 * q.std(), t2.mean() + 3 * t2.std()
        x = np.vstack([h, c, d])
        self.sofm = SOFM().fit(x, np.arange(len(x)) >= len(h) + len(c))
        return self

    def predict(self, f):
        x = f[self.inputs].to_numpy()
        q, t2, _ = self.aann.statistics(x)
        out = pd.DataFrame({"q_ratio": q / self.q_lim, "t2_ratio": t2 / self.t2_lim})
        out["q_alarm"], out["t2_alarm"] = out.q_ratio > 1, out.t2_ratio > 1
        out["sofm_alarm"] = self.sofm.alarm(x)
        out["fused_alarm"] = out[["q_alarm", "t2_alarm", "sofm_alarm"]].sum(axis=1) >= 2
        return out


def persistent(alarm):
    run = best = 0
    for a in alarm:
        run = run + 1 if a else 0
        best = max(best, run)
    return best >= PERSIST_S


# ---------------------------------------------------------------- evaluation

ALARMS = ["q_alarm", "t2_alarm", "sofm_alarm", "fused_alarm"]


def pick(df, group, ids):
    return df[df.file.isin([f"{group}{i}" for i in ids])].reset_index(drop=True)


def evaluate():
    df = load_features()
    pairs = [(2 * k + 1, 2 * k + 2) for k in range(5)]
    windows, blend, gain = [], [], []
    for k, test in enumerate(pairs):
        cal = pairs[(k + 1) % 5]
        train = [i for p in pairs if p not in (test, cal) for i in p]
        raw = [(read_signals(DATA / f"H{i}.csv"), read_signals(DATA / f"D{i}.csv")) for i in test]
        mixed = {s: pd.concat([window_features(np.sqrt(1 - s) * h + np.sqrt(s) * d) for h, d in raw],
                              ignore_index=True) for s in (0.01, 0.02, 0.05, 0.1, 0.2, 0.5)}
        for name, inputs in SETS.items():
            det = Detector(inputs).fit(pick(df, "H", train), pick(df, "H", cal), pick(df, "D", train))
            for g in "HD":
                f = pick(df, g, test)
                windows.append(pd.concat([f[["file", "second"]], det.predict(f)], axis=1)
                               .assign(inputs=name, fold=k + 1, bottleneck=det.aann.bottleneck))
            for s, f in mixed.items():
                blend.append({"inputs": name, "fold": k + 1, "damaged_power_share": s,
                              **det.predict(f)[ALARMS].mean()})
            for db in (1, 3):  # healthy signal, one sensor reads too high
                for c in CHANNELS:
                    f = pick(df, "H", test)
                    f[[f"{c}_b{j}" for j in range(3)]] += db / 20
                    gain.append({"inputs": name, "fold": k + 1, "gain_db": db, "channel": c,
                                 **det.predict(f)[ALARMS].mean()})
        print(f"fold {k + 1}/5 done", flush=True)

    w = pd.concat(windows, ignore_index=True)
    w["gearbox"] = np.where(w.file.str[0] == "H", "healthy", "damaged")
    files = (w.groupby(["inputs", "gearbox", "file"], sort=False)
             .agg(**{a: (a, "mean") for a in ALARMS}, q_ratio_median=("q_ratio", "median"),
                  t2_ratio_median=("t2_ratio", "median"), file_alarm=("fused_alarm", persistent))
             .reset_index())
    blend = pd.DataFrame(blend).groupby(["inputs", "damaged_power_share"])[ALARMS].mean().reset_index()
    gain = pd.DataFrame(gain).groupby(["inputs", "gain_db"])[ALARMS].mean().reset_index()
    TABLES.mkdir(parents=True, exist_ok=True)
    for name, t in {"files": files, "blend_test": blend, "gain_test": gain}.items():
        t.round(4).to_csv(TABLES / f"gearbox_failure_detection_{name}.csv", index=False)
    plot(w, blend)
    print("\nShare of 1 s windows in alarm, held-out files:")
    print(w.groupby(["inputs", "gearbox"])[ALARMS].mean().round(4).to_string())
    print("\nFiles with a persistent alarm:")
    print(files.groupby(["inputs", "gearbox"]).file_alarm.agg(["sum", "size"]).to_string())
    print("\nBottleneck per fold:", w.groupby(["inputs", "fold"]).bottleneck.first().to_dict())
    print("\nHealthy signal mixed with damaged signal:\n" + blend.round(3).to_string(index=False))
    print("\nHealthy signal, one sensor gain changed (all alarms are false):\n"
          + gain.round(3).to_string(index=False))


def plot(w, blend):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    ink, muted, grid, surface = "#191919", "#666666", "#e6e6e6", "#ffffff"
    colors = {"healthy": "#257de0", "damaged": "#f47230"}
    plt.rcParams.update({"font.size": 10, "axes.edgecolor": grid, "axes.labelcolor": muted,
                         "xtick.color": muted, "ytick.color": muted, "text.color": ink,
                         "figure.facecolor": surface, "axes.facecolor": surface,
                         "axes.spines.top": False, "axes.spines.right": False})
    FIGURES.mkdir(parents=True, exist_ok=True)

    fig, axes = plt.subplots(2, 2, figsize=(11, 6.5), sharex=True)
    for col, name in enumerate(SETS):
        for row, (stat, label) in enumerate([("q_ratio", "Q / alarm limit"), ("t2_ratio", "T² / alarm limit")]):
            ax = axes[row, col]
            for g, marker in (("healthy", "o"), ("damaged", "^")):
                s = w[(w.inputs == name) & (w.gearbox == g)]
                x = s.file.str[1:].astype(int) + (s.second - 30) / 75
                ax.scatter(x, s[stat], s=7, color=colors[g], marker=marker, linewidths=0, label=g)
            ax.axhline(1, color=ink, lw=1, ls="--")
            ax.set_yscale("log")
            ax.grid(axis="y", color=grid, lw=0.7)
            ax.set_axisbelow(True)
            ax.set_xticks(range(1, 11))
            if row == 0:
                ax.set_title(f"Input set: {name}", loc="left", fontsize=11)
            else:
                ax.set_xlabel("Recording number (H1–H10, D1–D10)")
            if col == 0:
                ax.set_ylabel(label)
    handles, labels = axes[0, 0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="upper right", ncol=2, frameon=False, markerscale=2.5)
    fig.suptitle("Held-out recordings against the alarm limit (dashed), one point per second",
                 x=0.01, ha="left", fontsize=12)
    fig.tight_layout()
    fig.savefig(FIGURES / "gearbox_failure_detection_statistics.png", dpi=150)

    fig, ax = plt.subplots(figsize=(7, 4))
    for name, color, marker in (("level", "#257de0", "o"), ("shape", "#f47230", "^")):
        s = blend[blend.inputs == name]
        ax.plot(100 * s.damaged_power_share, 100 * s.fused_alarm, color=color, lw=2, marker=marker, ms=7,
                label=f"{name} inputs")
    ax.set_xscale("log")
    ax.set_xticks([1, 2, 5, 10, 20, 50], ["1", "2", "5", "10", "20", "50"])
    ax.minorticks_off()
    ax.set_xlabel("Share of signal power from the damaged gearbox (%)")
    ax.set_ylabel("Seconds in alarm (%)")
    ax.set_title("Simulated weaker fault: healthy and damaged signals mixed", loc="left", fontsize=11)
    ax.grid(axis="y", color=grid, lw=0.7)
    ax.legend(frameon=False)
    fig.tight_layout()
    fig.savefig(FIGURES / "gearbox_failure_detection_sensitivity.png", dpi=150)


# ---------------------------------------------------------------- train / predict

def train(inputs):
    df = load_features()
    cal = (3, 8)  # spread over the run, because the healthy levels drift from H1 to H10
    d = Detector(SETS[inputs]).fit(pick(df, "H", [i for i in range(1, 11) if i not in cal]),
                                   pick(df, "H", cal), pick(df, "D", range(1, 11)))
    MODEL.parent.mkdir(parents=True, exist_ok=True)
    a, s = d.aann, d.sofm
    np.savez(MODEL, inputs=d.inputs, q_lim=d.q_lim, t2_lim=d.t2_lim, theta=a.theta, sizes=a.sizes,
             a_mean=a.mean, a_std=a.std, t_mean=a.t_mean, t_prec=a.t_prec, weights=s.weights,
             s_mean=s.mean, s_std=s.std, fault_cluster=s.fault_cluster)
    print(f"saved {MODEL}")


def load_model():
    if not MODEL.exists():
        sys.exit("No saved model: run the 'train' command first.")
    m = np.load(MODEL)
    d = Detector([str(c) for c in m["inputs"]])
    d.q_lim, d.t2_lim = float(m["q_lim"]), float(m["t2_lim"])
    d.aann = a = AANN(int(m["sizes"][1]), int(m["sizes"][2]))
    a.sizes = [int(v) for v in m["sizes"]]
    a.theta, a.mean, a.std, a.t_mean, a.t_prec = (m[k] for k in ("theta", "a_mean", "a_std", "t_mean", "t_prec"))
    d.sofm = s = SOFM()
    s.weights, s.mean, s.std, s.fault_cluster = (m[k] for k in ("weights", "s_mean", "s_std", "fault_cluster"))
    return d


def predict(path):
    d, f = load_model(), window_features(read_signals(path))
    if len(f) < PERSIST_S:
        sys.exit(f"Need at least {PERSIST_S} s of data, got {len(f)} s")
    out = d.predict(f)
    print(f"{Path(path).name}: {'ALARM' if persistent(out.fused_alarm) else 'no alarm'} "
          f"({out.fused_alarm.mean():.0%} of {len(out)} s in fused alarm; "
          f"Q {out.q_alarm.mean():.0%}, T2 {out.t2_alarm.mean():.0%}, SOFM {out.sofm_alarm.mean():.0%})")
    res = pd.Series(d.aann.statistics(f[d.inputs].to_numpy())[2].mean(axis=0), index=d.inputs)
    share = res.groupby(res.index.str.split("_").str[0]).sum().sort_values(ascending=False) / res.sum()
    print("  largest deviations:", ", ".join(f"{c} {v:.0%}" for c, v in share.head(3).items()))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("evaluate", help="cross-validate on held-out files, write tables and figures")
    t = sub.add_parser("train", help="fit on all files and save the model")
    t.add_argument("--inputs", choices=SETS, default="shape")
    sub.add_parser("predict", help="score one CSV with the saved model").add_argument("csv", nargs="+")
    args = ap.parse_args()
    if args.cmd == "evaluate":
        evaluate()
    elif args.cmd == "train":
        train(args.inputs)
    else:
        for path in args.csv:
            predict(path)


if __name__ == "__main__":
    main()
