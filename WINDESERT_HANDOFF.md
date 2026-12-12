> **Copy kept in the data repo** (`ChristianEkstrom/Fixathon`, `cases/wind_diagnostics/handoff/`), revised by
> Christian on 2026-12-12. It is written for the Claude Code session that builds the app in
> [`dpiterpaat/Windesert`](https://github.com/dpiterpaat/Windesert): "this repo" below means Windesert.
> Section 0 holds Christian's revisions and wins over the rest; edited lines are marked **[rev]**.
> Nothing here is app code. Do not copy data files into Windesert (public).

# Windesert: handoff to Claude Code

Written 12 Dec 2026, about 14:15 Stockholm time, from the planning project (chats, project notes, Google Docs, the Hugging Face dataset and the local clone of this repo). You cannot see any of those sources. Everything you need from them is in this file. Where something was never discussed, it says "not decided". Where I am not sure, it says "(unverified)".

Read `CLAUDE.md` and `AGENTS.md` in this repo before you change anything. Their rules still apply and win over anything here that conflicts with them.

---

## 0. Revisions by Christian (12 Dec, about 15:45, completed about 16:30). Read this first; it wins over sections 1–10

Christian's data work (private repo `ChristianEkstrom/Fixathon`, branch `case/wind_diagnostics`) takes
precedence over this handoff where they disagree. The facts below were checked in the data today. Where a
section further down was wrong, it was edited in place and marked **[rev]**.

**0.1 Target architecture.** The team's model plan is `cases/wind_diagnostics/MODEL_PLAN.md` in that repo:
(A) SCADA normal-behaviour models → (B) vibration health index → (C) failure-mode attribution →
(D) hazard / remaining life → (E) cost and decision. **The hackathon build is layer A plus a simple
layer E**, with per-component labels. Layers B and D are R7 and R8 (stretch). Layer C is a next step. The
workflow doc's steps 4 and 5 were **not rejected**. Step 5 (an open-source model we can extend) is
answered by building our own pipeline from open-source libraries, which is what R1 does. Step 4 (methods
for the data gaps) is partly done and feeds the "next steps" slide (0.9).

**0.2 Q1 answered.** The repo with `get_data.py`, `DATA_CATALOG.md` and `DATA_VERSION` is
`ChristianEkstrom/Fixathon` (private). You do not need it to build: download from Hugging Face directly.
Where the pipeline lives: **decided, in Windesert** (the app and everything built goes there). The data
repo stays for data evaluation only.

**0.3 Lead time: the CARE windows do not allow "days early" before `event_start`.** Prediction rows before
`event_start`, checked per event:

| Event | Prediction rows before `event_start` | Status of those rows | Event window (`event_start` → `event_end`) |
|---|---|---|---|
| A 51 / 72 | 2 / 3 days | all 4 (downtime) | 11.6 / 7 days |
| A 10 | 2 days | all 4 (downtime) | 7 days |
| A 0 | 2 days | 0 | 14 days |
| A 40 | 1 day | 0 | 31 days |
| B 53 | **0** | – | 42 days |
| B 27 | 2 days | 0 | 61 days |
| B 77 | 3 days | 0, 1 | 60 days |
| C 12 | **0** | – | 22 days |
| C 39 | 2 days | mostly 0 | 5 days |
| C 49 | 3 days | 0 | 4 days |

So an alarm can be at most 0–3 days before `event_start`, and for farm A those days are downtime. **New
default for Q6:** a fault counts as caught if the alarm fires between the start of the prediction rows and
`event_end`. Report lead time as **days before `event_end`**, labelled "before the end of the logged fault
window". Whether `event_end` is the stop or repair is unverified: say so on screen. Also report whether the
alarm came before `event_start`. Change the headline (R5) accordingly.

**0.4 The blind test is not perfectly blind: disclose it.** On 12 Dec, notebook 03 in the data repo already
looked at farm B and C event windows with a naive linear model (mean residual z per window). Nothing was
tuned on it. Still: freeze the rule on farm A only, and add one line to the results file and the screen:
"Farms B and C were inspected in an earlier exploratory check, but not used for tuning."

**0.5 What the earlier checks show, so the result is not a surprise** (naive model, event-window means):
- **Farm A:** a weekly median of the HSS bearing temperature at high power shows **no visible rise** before
  the gearbox events. The last 1–2 weeks before each event have no high-power data. Temperatures are whole
  degrees. The generator bearing temperature reaches 205 °C (sentinel): filter it.
- **Farm B:** rotor bearing temperature 2 is raised in 2 of 3 main bearing events (z 0.96 in 53, 1.58 in 77;
  at most 0.41 on the normal datasets). It is not raised in 27. A mean z of 1–1.6 means a 3σ-for-24-h rule
  may well miss them. That is an honest result: report it, do not loosen the rule after seeing it.
- **Farm C:** the oil level drops at event 12 (z −2.45), **but not specifically**: unrelated events 18 (rotor
  brake supply) and 16 (hub battery charger) drop as far (−2.67, −2.14). Event 49 shows only in nacelle
  vibration (−1.45); event 39 only marginally in oil pressure. Event 33 has gearbox oil temperature z ≈ 454,
  a sensor artefact. The filter pollution indicator reaches z 13.9 on a normal dataset (noisy).

**0.6 Farm C needs non-temperature targets and the full farm** (see R1, R2 [rev]). The gear oil faults are
oil system faults, not bearing damage. Add oil level (`sensor_94`), gearbox oil pressure (`sensor_117/118`)
and gear oil pump currents (`sensor_87–89`) as targets, plus gearbox oil and planetary bearing temperatures.
Farm C is complete (58 datasets): use **all 31 normal datasets** for false alarms, not 4. Treat **all
non-oil anomalies** as contrast events and report how many of them alarm (16 and 18 probably will on oil level).

**0.7 Power is normalised (0–1) in all three farms** (checked: max 0.98 / 1.03 / 1.04). `powerOutputMW` and
`ratedPowerMW` cannot be shown in MW. Show "% of rated" and "rated power not disclosed".

**0.8 Cost line (layer E light): use real prices for lost production.** The data repo has Rebase day-ahead
prices: SE4 mean 62.8 EUR/MWh in 2025 and 110.9 in 2026 (to 12 Dec); SE3 50.4 and 82.5. Lost production per
hour = rated MW (assumption slider) × mean normalised power during production × price. Example: 3 MW ×
0.3 × 63–111 EUR/MWh ≈ 60–100 EUR/h, so "a few hundred euros per hour" is the high end. Keep the two
assumption sliders of R6. Price is a sourced number (Rebase / ENTSO-E, attribution required); repair costs
remain assumptions.

**0.9 Honesty panel: failure modes the sensors cannot see.** From the gap analysis
(`results/02_ce_wind_failure_mode_gaps.md` in the data repo). The two most common bearing modes in the NREL
database (hardening / white etching cracks, 16 of 36; abrasion from contaminated oil, 15 of 36) have no data
anywhere. Nor do the main bearing in farms A and C, electrical erosion, or wear per start. Show them as "not
observable with current sensors, needs: acoustic emission / oil debris counter / shaft voltage" (next steps).

**0.10 Vibration stretch (R7, R8).**
- **HSS field bearing:** broadband RMS rises only ×1.3 over 50 days, while kurtosis rises 3.0 → 4.5 and
  crest factor 5.1 → 6.8. Use kurtosis or envelope features, not RMS. "2 MW turbine" is not in the dataset
  README (unverified).
- **NREL GRC:** one operating condition, 10 + 10 recordings. Split the held-out set by recording, or the
  accuracy will be trivially high.

**0.11 Data not for the app.** `b1_highres_scada` (1 Hz SCADA from one small turbine, new today) has no
documented origin or licence: do not use it in the public app. It supports the start/stop next step:
0.45 loaded starts per day, plus 67 unloaded idling spins that no status log counts as starts. One brake
application under rotation gave 1.7 × the normal peak torque. CARE is CC BY-SA 4.0 per the handoff (the data
repo says "see CARE README", unverified): add an attribution line on screen. Any JSON derived from it in the
public repo falls under share-alike.

**0.12 Unverified stat in the deck.** "76 % of confirmed gearbox damage records are bearing failures (NREL
GRD, 750 records)" could not be checked here. Report B in the data repo cites Sheng: 70 % bearings of 257
records. Check the source before using either.

**0.13 Alarm rule: conservative (pessimistic), two levels, fixed before testing (decided by Christian).**
When in doubt, the rule assumes damage: it should warn early and accept more false alarms rather than
miss a fault. This follows the usual condition-monitoring practice of two levels, an early *alert* and
an action *alarm* (ISO 17359 describes this; reference unverified, check before quoting it in the pitch).
Defaults, written into the frozen config before farm B or C is run:
- **Alert** (`monitor` / `warning` status): residual above 2σ for 6 h (36 valid 10-min rows).
- **Alarm** (`critical`): residual above 3σ for 24 h (144 rows).
- **Absolute limit:** also alarm if a temperature exceeds the highest value seen in that turbine's training
  rows by a set margin, whatever the residual. A drifting model must not hide a hot bearing. Margin
  default 5 °C (assumption).
- Rows with status 3 or 4 break a run but do not reset an active alert or alarm. An alert or alarm stays
  on until the residual has been below 1σ for 24 h (latching, as is usual for protection logic).
- Catches and false alarms are reported **for both levels**. The headline uses the alert level, because
  that is what an operator would act on first.
- For the vibration stretch (R7): if a severity threshold is needed, use ISO 10816-21 (wind turbines with
  a gearbox) zones rather than a self-made limit. Reference unverified; check that it applies first.

**0.14 How alarms are linked to failures: compare against known failure signatures (decided by
Christian).** The model is **not** taught failures during training, and it does not need to be. The
normal-behaviour model trains only on healthy rows. Its job is to turn raw sensor values, which differ
per turbine and season, into a comparable deviation (residual z per sensor). The link to failure comes
after that: compare the current deviation pattern with the patterns that came before the failures we
already know, and say which one it resembles.
- **Signature library (build in `model/`, small JSON):** one entry per known failure type, with *which
  sensors deviate, in which direction, and how fast*.
  - **From the data on Hugging Face:** the CARE events (gearbox bearing A51/72 and A10, generator
    bearing A0 and A40, main bearing B53/B27/B77, gear oil C12/C39/C49), each as the residual pattern
    over its prediction window. Lab run-to-failure bearings (XJTU-SY, IMS, FEMTO, HSS field) are used for
    the vibration stretch.
  - **From the reports in the data repo (`references/wind_reports/`):** expected symptoms per mode.
    Examples: bearing temperature up without gear oil temperature up points to bearing damage. Oil
    temperature up with oil pressure or level down points to lubrication starvation or a leak (the
    documented root cause of the NREL GRC damage). Reports also give how common each mode is (0.9).
- **Matching:** for each turbine, the latest deviation pattern is compared with every signature (for
  example rank by correlation over the sensors that exist on that turbine). Output: "resembles: main
  bearing damage (B53, B77)" plus the component. Modes the turbine has no sensor for are "not
  observable" (0.9).
- **Maintenance suggestion:** taken from the signature it resembles (component, typical window length
  from the CARE event, report recommendation), shown on the operator card (R6).
- **Honest test:** match each CARE event leave-one-out, so its own signature is never used. With 11
  events, report it as counts ("3 of 6 matched the right component").
- **Time:** if this does not fit before 16:15, ship the rule-based symptom table from the reports
  (a few if-then rules on the residual signs) and list the data-driven library as the next step.

**0.15 Oil faults: the primary detection method is wear particles in the oil (decided by Christian).**
Reference: C. Wang, H. Zhang, D. Huo, Z. Yang, X. Zhang, G. Li, G. Yang, Y. Sun, "A sensor containing
high permeability material for mechanical wear particle detection", *Sensors and Actuators A: Physical*
349 (2023) 114075, https://doi.org/10.1016/j.sna.2022.114075.
- **What the paper shows** (full text read 2026-12-12; 7 pages; Elsevier, all rights reserved, so the PDF is
  not stored in either repo):
  - **Principle:** an inductive sensor. A multi-layer coil (5 layers × 24 turns) with four permalloy pieces
    concentrates the field in the channel. Iron particles raise the coil inductance (positive pulse);
    copper particles lower it (negative pulse, eddy currents). So one sensor tells **ferrous from
    non-ferrous** debris. The pulse amplitude grows with particle size, so it **sizes and counts** particles.
  - **Limits it detects:** iron 30–300 µm, copper 85–300 µm. The SNR is about 6 × that of a single coil
    (60 µm iron: 14.6 vs 3.2). For comparison the paper cites the commercial GasTOPS MetalSCAN: 70 µm iron,
    270 µm copper.
  - **Test conditions:** lab only, a microfluidic chip, flow 40 µL/min, hydraulic oil L-HM 46 (not gear oil),
    2 MHz / 2 V excitation, particles mixed into 100 ml of oil. The data is confidential.
  - **What it does not give:** no field or wind turbine test, no particle-count trend over a gearbox's life,
    and **no alarm thresholds** or link from particle count to wear stage. A gearbox oil loop runs at litres
    per minute, about 10⁵ times the test flow, so a real installation needs a sampling or bypass line
    (our inference, not in the paper).
  - **Claim it makes** (introduction, cited): about 51 % of gear faults relate to abnormal wear from
    insufficient lubrication. Its source has not been checked.
- **What this means for the build:** wear-particle sensing is the method the tool names first for
  `lubrication`, `contamination` and `wear` on the gearbox. The reasons: abrasion from contaminated oil is
  the second most common bearing mode in the NREL database. That particles show up before the temperature
  rises is commonly assumed but not shown in this paper.
  **No open dataset has particle counts** (gap analysis §5), and the organisers rule out synthetic data. So:
  - The operator card and the honesty panel (0.9) show "Primary method: online wear-particle sensor in the
    gear oil (Wang et al. 2023), not installed on these turbines".
  - The alarm that the app actually shows for oil faults comes from the SCADA proxies in 0.6 (oil level,
    oil pressure, pump current, filter pollution), labelled **"secondary evidence, SCADA proxy"**.
  - Do not invent particle counts, a particle trend chart or a particle threshold.
  - What the app may say: the sensor would report particle **count, size and type** (ferrous / non-ferrous).
    Iron debris points to gear and bearing steel; copper points to brass or bronze parts such as bearing
    cages (our mapping, not from the paper).
  - Thresholds: none from this paper. If one is needed, take it from an oil-cleanliness standard
    (ISO 4406 codes or the OEM's limits; unverified which applies) and label it as such.
  - Pitch: "the next step is an inductive particle sensor in the oil loop (Wang et al. 2023: 30 µm iron,
    85 µm copper in the lab)".
- Signature library (0.14): the report symptoms for lubrication and contamination list "particle count
  rising" as the leading symptom, with "not measured" on every CARE turbine.

**0.16 Reliability layer: typical downtime and failure rates from Dao, Husayn & Dao (2025) (adopted by
Christian).** Method note: `docs/RELIABILITY_METHOD.md` in the data repo. The paper is open access, CC BY,
and may be cited in the public app.
- **Method:** failures and downtimes are taken from SCADA (power below P_min while the wind is above
  cut-in, checked against status logs). Censored exponential, Weibull and modified Weibull models are then
  fitted (MLE) and chosen by AIC/BIC. Our condition alarm then raises or lowers that baseline risk for the
  individual turbine (proportional hazards).
- **Paper's results** (EDP onshore farm, Portugal, 2016–2017, 2 MW turbines, 27 failures):
  - gearbox 0.40 failures per turbine-year, mean downtime 37.3 h
  - generator group 1.20 per turbine-year, 80.7 h
  - whole turbine 2.70 per turbine-year, 62.6 h, availability 97.6 %
- **Use in the build (R6 cost line):** show "typical downtime per gearbox failure: about 37 h (Dao et al.
  2025, EDP farm)" next to the downtime slider, as the sourced reference value. A full gearbox
  *replacement* (crane, parts, order lead time) is a different and much longer case: keep it as the
  weeks slider and label it an assumption. Do not use the paper's numbers as a failure probability for a
  CARE turbine. Nothing has been fitted on our own data yet; that needs the EDP open data 2016–2017, which
  has not been fetched.
- CARE farm A is also an EDP onshore farm in Portugal and may hold the same turbines as the paper
  (unverified). Do not present them as independent evidence.

**0.17 HSS field bearing (R8): three facts are not in the files.**
- The sampling rate is not stored in the files: 585 936 samples = 6 s × 97 656 Hz is an assumption.
- The tacho pulse times reach 40 s, which does not fit a 6 s record.
- The fault type ("inner race") comes from the MathWorks example, not from the data we have.

So R8 must not show a fault type or a time scale as fact. Label them "per the dataset publisher,
unverified". Starts per day at 10 min, for operator context: CARE A 2.3–2.8, B 1.0–1.5, C 0.5–1.0.

**0.18 New on Hugging Face today** (checked 12 Dec about 16:30; the data repo now pins `34ebd30`, which
includes it):
- Commits `5226f87` and `34ebd30` by xinbency: `wind_diagnostics/processed/nrel_grc_gearbox/H1–H10.csv`
  and `D1–D10.csv`. 20 files, 4.8 GB (235–246 MB each). They are a direct conversion of the raw zips: no
  time column (40 kHz implied); healthy files have `Speed` + `AN3–AN10`, and there `Speed` is the pulse
  signal (about 0.0006), not rpm. Damaged files have `Speed` in rpm (about 1800), `Torque` (undocumented,
  about 141) and `AN3–AN10`.
- **Use for R7:** read these CSVs instead of unpacking the zips. Download one or two first: they are large.
- **Licence unchanged:** NREL data, no redistribution, team use only (section 8). Never in Windesert, the
  Vercel demo or any public link; summary counts only.
- Built by `cases/wind_diagnostics/scripts/build/build_nrel_grc_gearbox.py` in the data repo: 2 400 000 rows
  per file, original channel order, float32, CRC-checked against the zips. See `DATA_CATALOG.md`.
- **Do not use `Speed` or `Torque` as features for healthy vs damaged.** `Speed` is rpm in D1–D10 but a raw
  pulse signal in H1–H10, and `Torque` exists only in the damaged files. Either would give a perfect but
  meaningless classifier. Use `AN3–AN10` only.
- Nothing else new: the other folders are as described in section 5 and in the data repo's `DATA_CATALOG.md`.

**0.19 Where the evidence is: data repo `ChristianEkstrom/Fixathon` (private), branch
`case/wind_diagnostics`.** Jacob needs read access. Read these before deciding anything about methods:
- `cases/wind_diagnostics/MODEL_PLAN.md`: the target architecture (layers A–E) and the first checks.
- `docs/RELIABILITY_METHOD.md`: the reliability layer (0.16).
- `docs/WORKFLOW.md`: the team's leading six-step target document.
- `cases/wind_diagnostics/results/02_ce_wind_failure_mode_gaps.md`: failure modes vs data, measurement
  needs (§5), update after the new data (§6).
- `cases/wind_diagnostics/STATUS.md` §13–15: model plan, farms B/C and HSS, turbine B1.
- `cases/wind_diagnostics/DATA_CATALOG.md`: every source with caveats and licence.
- Notebooks `03_ce_new_wind_data_crosscheck.ipynb` (CARE B/C, HSS) and `04_ce_b1_highres_scada.ipynb` (B1).

**0.20 Who to ask: two Claude sessions on Christian's computer did the data work.**
- `Norrsken Fixathon 2026 – spår 2B (fork)` (ref `[ef6133]`): CARE B/C, HSS, B1, gap analysis §6 and the
  reliability method.
  - Transcript id `ad51c7bd-41e0-4d3f-b9fc-51c80e773964`, at
    `/home/christian/.claude/projects/-home-christian-Github-repos-Norrsken-fixathon-2026/ad51c7bd-41e0-4d3f-b9fc-51c80e773964.jsonl`.
    It is long and untidy.
- `Prediktiv modell analysmetoder` (ref `[23d5a0]`): `MODEL_PLAN.md`, the first checks in 0.3–0.5 and
  this revision.
- **Reachability:** both can be reached with `SendMessage` by name, and the transcript file can be read,
  **only from a session on Christian's computer**. A session on Jacob's Mac cannot reach them. From there,
  ask Christian, or rely on the repo files in 0.19, which hold everything that was decided.
- Session answers are not a substitute for the repo: anything decided must end up in the data repo or in
  this file.

---

## 1. Purpose

### What Windesert is for
Windesert is an early-warning tool for wind turbine **gearboxes and bearings**. It does three things, in this order of priority:
1. **Detect:** learn each turbine's normal gearbox, bearing and oil temperatures from 10-minute SCADA data, and raise an alarm when the measured temperature drifts persistently above what the model expects.
2. **Confirm (stretch):** use vibration features to tell a healthy gearbox or bearing from a damaged one, and name the fault type (inner race, outer race, cage).
3. **Plan (stretch, indicative only):** fit a wear trend and give a "service within about X days" estimate, shown as a range.

The output for the operator is: which turbine, which part, how bad, and when to service it, plus a plain-language recommendation with a cost comparison (planned repair now vs unplanned stop).

### Who uses it
Wind farm operators and maintenance planners (O&M). The problem statement in the pitch comes from a team interview with a wind operator on 12 Dec: gearboxes fail at least once in a turbine's life, failures cluster in winter, and a replacement gearbox has a long order lead time. Supporting stat used in the deck: 76% of confirmed gearbox damage records are bearing failures (NREL Gearbox Reliability Database, 750 damage records, 2009 to Aug 2015, US DOE Sep 2015).

### The hackathon
- Event: Norrsken Fixathon Skåne, Saturday 12 Dec 2026, X-Lab Lund. Challenge: "Energy & Sustainable Industry".
- Track: **ABB Track 2B, "Extend equipment life"** (condition monitoring, remaining useful life, output an operator can read). Track 3 was only an option if the load-adjustment stretch got built, and it is not in the current plan.
- **Deadline: 17:45 today** for all deliverables. Jury rounds are 6 minutes per table. The top 3 pitch at 18:45 (4 min pitch + 4 min questions).
- Deliverables: a Google Slides deck (problem, solution, how you use AI, impact, team), a 45 to 60 second video with voiceover, and a **prototype link**. The prototype link is very likely the Vercel deployment of this repo (unverified, never stated outright).
- Judging criteria: Problem; Solution & AI; Impact & path forward; Team & submission.
- The organisers stress "small, working, credible" over ambitious, and **no synthetic data shown as real**.

### What "done" looks like for the hackathon
By about **16:45** (so jacob has an hour for screenshots, deck, video and submission):
- [ ] The dashboard shows real turbines from the CARE data (not the mock farm), each with measured vs predicted temperature, the alarm, and the logged failure date.
- [ ] A blind test result exists and is shown: "Tuned on farm A, tested on farms B and C, which were not used for tuning: caught X of 6 real component faults, on average Z days before the end of the logged fault window, with N false alarms on M normal periods." **[rev]** (see 0.3, 0.4)
- [ ] Each alarm has an operator card: plain-language recommendation, the component, and a cost line with a downtime-cost slider.
- [ ] Anything still mock is clearly labelled as demo data.
- [ ] `npm run build` and `npm run lint` pass, a PR is open, and the Vercel preview works.

---

## 2. Current state

### What is in the repo (checked in the local clone at commit `1ac0d26`, "Merge pull request #1 from dpiterpaat/dpiterpaat/dashboard-shell")
I could not fetch from GitHub, so newer pushes may exist. Run `git fetch && git log origin/main` first.

Built:
- **Stack:** Vite 8, React 19, TypeScript, Tailwind v4, shadcn/ui on Base UI, React Router v7, TanStack Query, Supabase client, deck.gl 9.4 + MapLibre (CARTO dark-matter basemap, no key), lucide icons, Geist fonts.
- **`/` Dashboard (`src/pages/Dashboard.tsx`):** a tilted 3D map of 4 turbines (70% of screen height) using `public/models/turbine.glb` with a spinning rotor and status rings, a floating header with output, average bearing health and critical count, plus four panels: Main bearing status, Main bearing health trend (monthly SVG chart with an "action threshold" at 40), Failure modes detected, and Maintenance priority (sorted by RUL).
- **`/turbines/:id` (`src/pages/TurbineDetail.tsx`):** a temporary page with four stat tiles and the diagnosis line. The code says "Parts, sensors and the 3D exploded view come in the next step". `public/models/turbine-parts.glb` (nacelle internals with sensor nodes for main bearing, gearbox and generator) exists for that, and `public/models/README.md` documents it.
- **Left nav rail:** Fleet map works. Alerts, Maintenance, AI models and Settings show "(coming soon)".
- **Data:** `src/data/types.ts` is the "data contract between the dashboard and the model team". `src/data/turbines.ts` is **100% mock**: "Windesert Demo Farm", 4 made-up V136-4.2 MW turbines near Skåne (13.74 E, 55.62 N), monthly trends for Jan to Dec 2026. The header shows a "Demo data" badge.
- **Supabase:** only `supabase/migrations/0001_profiles.sql` (profiles table). No feature uses Supabase. There is no auth.
- **Agent setup:** `.claude/agents/` (frontend-builder, supabase-backend, ui-reviewer), `.claude/commands/feature.md`, `CLAUDE.md`, `AGENTS.md`, PR template, CODEOWNERS (`* @dpiterpaat`), `vercel.json`.

Not built (everything from the model side):
- No Python, no model, no data loading, no alarm logic, no test results.
- No operator card, no LLM call, no cost line or slider.
- No measured-vs-predicted chart, no alarm or failure-date markers.

### Where the chats and the code disagree
Flag these, and don't silently pick a side on the ones marked "coordinate":
1. **Main bearing vs gearbox.** The code is built around the **main bearing** (`bearingHealth`, "Main bearing status", `NEXT_ACTION` like "Replace main bearing"). The plan focuses on **gearbox, gearbox bearing and gear oil** (farm A has gearbox and generator bearing failures, farm B has main/rotor bearing damage, farm C has gear oil faults). Coordinate: the UI wording has to cover several components. See section 4, R3.
2. **Failure modes.** `FailureModeId` is fatigue / wear / lubrication / misalignment / contamination with probabilities. No dataset gives those labels, so a model cannot honestly output those probabilities. The agreed alternative is to **label each alarm by component** (gearbox bearing, oil system, main bearing, generator bearing), which the CARE event descriptions support.
3. **Vibration RMS in mm/s at the main bearing.** No SCADA dataset has vibration. The only real-turbine vibration is one high-speed-shaft bearing (separate dataset, not one of the SCADA turbines). Don't fill `vibrationRmsMmS` with made-up numbers.
4. **Remaining useful life.** The code shows RUL as a precise number of days (up to 1,460). The plan says RUL is **indicative only**, a trend extrapolation shown as a range, and it's a stretch goal.
5. **Map positions and turbine model.** CARE data is anonymised: no coordinates, no turbine model, anonymised timestamps (farm A rows are dated 2022 to 2023). Any map layout is illustrative and must say so.
6. **Time axis.** The code uses monthly points for 2026. Real data is 10-minute rows over roughly a year or more per dataset.
7. **Earlier plan said Streamlit.** At 13:39 to 13:53 the plan was a Streamlit app. At 13:56 jacob said the teammate's frontend already exists and the model should connect to it. **This repo replaces Streamlit.** Don't build a Streamlit app.
8. **Where the Python code lives.** The Hugging Face dataset card says code and a data catalogue live in "the team's GitHub repo" (`scripts/data/get_data.py`, `cases/wind_diagnostics/DATA_CATALOG.md`, `DATA_VERSION`). **[rev]** That repo is `ChristianEkstrom/Fixathon` (private, branch `case/wind_diagnostics`). It also holds `MODEL_PLAN.md`, the target architecture (see 0.1). See Q1.
9. **Supabase.** The README and `CLAUDE.md` assume Supabase-backed features. Nothing in the plan needs a database. See Q2.

---

## 3. Decisions

### Product and scope
| Decision | Reason | Rejected alternatives (don't revisit) |
|---|---|---|
| Build **wind gearbox and bearing diagnostics** (pivot at 12:32 on 12 Dec). | Fits ABB Track 2B almost word for word. Real labelled turbine failures exist. | **Run-or-rest planner** (price-aware start/stop decisions using bearing health and day-ahead prices). It was the earlier angle on 11 to 12 Dec, but the gap is partly taken: ONYX Insight "Cortex" (launched 21 Sep 2026) already weighs component RUL against revenue. The load-adjustment idea was kept only as an optional stretch and is **not** in the current plan. |
| Core method: **normal-behaviour model** per turbine predicting temperatures (farm C: also oil level and pressure, see 0.6) from operating conditions, alarm on the residual. This is layer A of `MODEL_PLAN.md`. **[rev]** | Industry-standard, buildable in about 3 hours, gives real test numbers. | Searching further for a ready-made model that covers every failure mode (none exists, eats time). Workflow step 5 is met by our own open-source pipeline (0.1). **[rev]** |
| Model: **LightGBM** (or scikit-learn gradient boosting). | Fast, standard, no GPU. | Deep learning. Training "a traditional ML model within a day" was doubted in the software notes, but the plan uses a small gradient-boosting model, which is fine. |
| Inputs: power, wind speed, rotor speed, ambient/outside temperature. Targets: gearbox bearing, gear oil, main/rotor bearing and generator bearing temperatures. | Those are the drivers of temperature, so the residual isolates abnormal heat. | Separate energy demand input (already reflected in price, and price isn't used now). |
| Alarm rule: **[rev]** conservative two-level rule (alert 2σ for 6 h, alarm 3σ for 24 h, absolute limit, latching; see 0.13), fixed before farm B or C is run, tuned on farm A only. | Simple, explainable, testable; a pessimistic rule warns rather than misses. | Tuning on all data. A single 3σ level. |
| **Blind test on farms B and C together** with the frozen rule (changed 14:20 on 12 Dec). Farm A is the tuning farm only. **[rev]** Disclose the earlier exploratory look at B and C (0.4). | Farm B alone has only 3 real component faults, all main bearing damage, which farm A has no sensor for, so "caught X of 3" is thin. Together B and C give 3 main-bearing faults + 3 gear-oil faults + 40 normal periods (9 + 31) **[rev]**. Avoids over-optimistic results. | Testing on the same data used for tuning. Reporting farm B alone. |
| Within each CARE event, train **only on the `train` rows**, never on the run-up to the failure. | CARE already splits each dataset into training and prediction rows. | |
| Report results as **counts** ("caught 9 of 12, 2 false alarms"), not precise percentages. | Only about 12 real fault events. | Percentages that imply precision. |
| After the test is reported, it's fine to **retrain on everything for the demo display**. | Standard practice. The reported numbers must still be the blind-test numbers. | |
| **Label each alarm by component** (gearbox bearing, oil system, main bearing, generator bearing). | From the teammate's workflow doc, and supported by CARE event descriptions. | Probabilities per failure mode (fatigue, wear, etc.), which have no labels in the data. |
| **Operator card written by Claude** (LLM): alarm, drifting sensor and trend turned into one plain-language recommendation. | It's the visible AI in the demo, about 20 minutes of work. Example agreed: "Gearbox bearing 2 running 6°C hot for 9 days, inspect within 2 weeks". | |
| **Cost line on the operator card** with **two assumption sliders**: "planned repair now" vs "unplanned gearbox replacement + X weeks of lost production" (changed 14:20 on 12 Dec). | From the teammate's workflow doc, cheap, strengthens the impact story. A stopped turbine only loses a few hundred euros of production per hour (unverified), so the real cost of a failure is the unplanned replacement (crane, parts, weeks of downtime), not an hourly rate. | A full cost model per failure mode. **General-industry per-hour downtime figures (ABB ~$125k/h, Siemens 2024 $36k to $2.3M/h): they describe whole factories, not one turbine, and a jury member who knows wind would catch it.** |
| If no Claude API key is available, make the card **from a template**. | jacob must set `ANTHROPIC_API_KEY` himself. Claude never handles the key. | |
| **Connect the model to this existing frontend.** | jacob, 13:56: "my teammate has already develop the frontend so it should just be connected to that as we'll adjust it if needed". | Streamlit (the earlier plan). Lovable-only build. |
| **Stop adding datasets** (13:12). | Enough real labelled data for the time left. | Hill of Towie (gear oil pressure, 1.4 GB per year), more farms. |

### Data decisions
- Use **CARE to Compare** farms A, B and C (real SCADA with labelled events) as the main data. Farm A **is** the EDP Portugal farm, so it replaces the earlier EDP Mendeley xlsx plan.
- Rejected data: CMAPSS (jet engines, wrong domain), Kelmarsh/Penmanshiel (no failure labels), Hill of Towie (no failure log, large), Paderborn run-to-failure (metadata only, no vibration), any **synthetic data** for missing failure modes (the organisers rule it out; gaps go under "next steps").
- Oil contamination: there is **no** open data with particle or debris counts. Farm C's oil pressure, oil level and filter clogging signals are the indirect stand-in. **[rev]** Particle sensing is the primary method for oil faults (0.15). It is shown as the method the tool relies on, not yet installed, and the SCADA proxies are labelled secondary.
- NREL GRC gearbox zips: jacob chose to upload them to the private Hugging Face dataset despite the NREL licence. **Team use only. Never put them, or anything derived that reproduces them, in this repo, the Vercel demo, or any public link.**

### Stretch and cut order
- Stretch (16:15 to 16:45, only if the core is done): vibration classifier on NREL healthy vs damaged files with held-out files; indicative remaining life from FEMTO and the 50-day turbine bearing.
- **Cut first if late:** vibration and remaining life move to "next steps". The minimum is: temperature alarm + blind test + operator card.

### Earlier idea work (all rejected for this build, listed so nobody reopens them)
Track 1 hydrokinetic site screener, maintenance window planner on CMAPSS, waste heat matchmaker, energy optimisation copilot, decarbonisation investment advisor, grid connection bottleneck tool, societal battery storage model, EV battery second-life planner, energy source vs machine lifespan, hydro start/stop wear pricing (already standard practice at Statkraft/SINTEF).

---

## 4. Requirements, in priority order

Work on your own branch per `AGENTS.md`. Keep each requirement a small PR where you can.

### R1. Data pipeline and normal-behaviour model (P0, the core)
Build an offline Python pipeline that reads CARE events, trains the model, applies the alarm rule and writes small JSON files the frontend imports.
- [ ] Loads CARE CSVs (semicolon-separated) for farm A events 0, 10, 40, 51, 72 (component failures) and farm A normal events 3, 13, 14, 17, 24, 25, 38, 69, 71, 92. Include the farm A hydraulic and transformer events (22, 26, 42, 45, 68, 73, 84) as negatives for "not a gearbox/bearing fault".
- [ ] Trains one model per dataset (one turbine, one event) on `train_test == "train"` rows only, using rows where `status_type_id` is 0 (normal operation) or 2 (idling), the statuses the CARE README calls normal. Excluding 2 for temperature modelling is fine if it helps; say which you did.
- [ ] Predicts each target temperature (see section 5) from power, wind speed, rotor rpm and ambient temperature. **[rev]** For farm C, also oil level, oil pressure and oil pump currents (0.6). Drop sentinel values first: farm A generator bearing 205 °C, farm C event 33 gearbox oil temperature (0.5).
- [ ] Computes the residual (measured minus predicted) and its σ from the training rows.
- [ ] **[rev]** Alert and alarm as in 0.13 (alert 2σ for 6 h, alarm 3σ for 24 h, absolute limit, latching). Gap handling as in 0.13.
- [ ] **[rev]** Compare each turbine's deviation pattern with the failure signature library and label the alarm with the component it resembles (0.14).
- [ ] Records, per event: first alarm time, the sensor/component that alarmed, peak residual in °C, and alarm duration.
- [ ] **Farm A events 51 and 72 are one failure:** both are turbine 21 in October 2023 (51 "Gearbox bearings damaged", 6 to 17 Oct; 72 "Gearbox failure", 10 to 17 Oct). Count them as one failure in every tally. Default (not decided): use the earlier `event_start` (event 51, 2023-10-06 01:30) for lead time, and count it as caught if the alarm fires in either dataset. So farm A has 4 distinct component failures: gearbox on turbine 21 (51 + 72), gearbox on turbine 10 (event 10), generator bearing on turbine 0 (event 0) and on turbine 10 (event 40).
- [ ] Runs without a GPU on a laptop in a few minutes. Uses LightGBM, or scikit-learn `HistGradientBoostingRegressor` if LightGBM won't install.
- [ ] Raw CSVs are never committed (see section 8). Only small output JSON goes into git.

### R2. Freeze the rule and blind-test it (P0)
- [ ] Farm A is the **tuning farm only**. All tuning (threshold, window, feature choice) is done on farm A. Write the frozen settings into a config file before touching farm B or C.
- [ ] The **blind test is farms B and C together**, run once with the frozen rule, and reported as one result. State this clearly on screen and in the results file.
  - Blind-test component faults (6): farm B 53, 27, 77 (main/rotor bearing damage) and farm C 12, 39, 49 (gear oil system).
  - Blind-test normal events: farm B 2, 21, 23, 52, 74, 82, 83, 86, 87 and **all 31 farm C normal datasets** **[rev]** (read `event_label == "normal"` from `care_farm_c/event_info.csv`; 36, 41, 54 and 88 are the same-turbine baselines).
  - Contrast faults (not gearbox/bearing; report separately, an alarm here is neither a catch nor counted as a normal-period false alarm): farm B 7, 19, 34 (transformer cell temperature), and **every farm C anomaly except 12, 39 and 49** **[rev]** (24 events: pitch, converter, hydraulic, communication and more). Report how many of them alarm; 16 and 18 are expected to on oil level (0.5). Farm C 9 and 33 (yaw/blade grease) are lubrication, not gearbox; list them separately inside the contrast set.
- [ ] Farm B faults are main bearing damage, which farm A has no sensor for. The rule transfers because it is residual-σ based, but say on screen that the farm B targets are rotor bearing temperatures not seen in tuning.
- [ ] Output a results file with: caught vs missed of the 6 blind-test component faults (counts), false alarms on blind-test normal events (counts), lead time in days for each caught event, the list of event ids per bucket, and the farm A tuning result separately.
- [ ] **[rev]** Caught = the alarm fires between the first prediction row and `event_end`. Lead time = `event_end` minus the first alarm, in days, plus a yes/no for "before `event_start`". CARE has only 0–3 days of prediction rows before `event_start` (0.3), so lead time to `event_start` cannot be measured. State the definition on screen.
- [ ] If tuning changes after you've seen farm B or C results, say so in the results file. Don't hide it.
- [ ] Optional: the CARE score (coverage, accuracy, reliability, earliness) from the CARE to Compare paper. Only add it if you can find the paper's exact definition. Otherwise report the counts.

### R3. Real data in the dashboard (P0)
- [ ] Replace the mock farm with the real turbines in a generated data file that the existing panels read. Keep `src/data/turbines.ts` mock data only if you need a fallback, and keep it labelled.
- [ ] Every turbine shows its farm and asset id (for example "Farm A · Turbine 21") and its event label.
- [ ] The map layout stays, but positions are illustrative. Add a visible note: "Layout illustrative. CARE data is anonymised, so real locations are unknown."
- [ ] Wording changes from "main bearing" only to the component that alarmed (gearbox bearing, gear oil, main/rotor bearing, generator bearing). This touches dashboard text in several panels owned by the frontend author, so keep it minimal and say so in the PR.
- [ ] The "Demo data" badge changes to a data-source label (for example "CARE to Compare, real SCADA") when real data is shown. Anything still mock keeps a "Demo data" label.
- [ ] Don't show numbers the data can't support: no failure-mode probabilities, no vibration mm/s, no inspection dates. Hide those tiles or mark them "not available in this dataset".

### R4. Turbine detail: measured vs predicted chart (P0)
- [ ] On `/turbines/:id`, a chart of measured vs predicted temperature over time for the alarming sensor, with the 2σ (alert) and 3σ (alarm) bands **[rev]**, the alert and alarm starts marked, and the logged event start/end marked.
- [ ] A small caption states training period vs prediction period.
- [ ] Follows `CLAUDE.md`: theme tokens only (status colors via `text-status-*`, `stroke-status-*`), no hex colors outside `index.css` and `map-config.ts`. Mobile first, works at 375 px.
- [ ] Downsample in the pipeline (for example to hourly or daily) so the JSON stays small.

### R5. Blind-test results view (P0)
- [ ] A panel or section that shows the headline sentence with real numbers: "Tuned on farm A, tested on farms B and C, which were not used for tuning: caught X of 6 real component faults, on average Z days before the end of the logged fault window, with N false alarms on M normal periods (and K alarms on L unrelated faults)." **[rev]**
- [ ] A small table of events: event id, farm, component, caught/missed, lead time in days, false alarm yes/no. Mark farm A rows as "tuning" and farm B/C rows as "blind test".
- [ ] A one-line honesty note: 6 blind-test faults and 4 tuning failures (farm A 51 and 72 counted as one), and CARE events are hand-picked, so a real fleet's false-alarm rate would differ. **[rev]** Add the disclosure from 0.4 and the "not observable" list from 0.9 (it can be a second small panel).
- [ ] Easy to screenshot for the deck (fits one screen at 1280 px).

### R6. Operator card with LLM and cost line (P0)
- [ ] For each alarming turbine: a card with component, how far above normal (°C), for how long (days), and a recommendation such as "inspect within 2 weeks".
- [ ] Text comes from Claude when `ANTHROPIC_API_KEY` is set, otherwise from a template. Never put the key in the frontend or the repo: Vite exposes `VITE_*` variables to the browser. The default approach is to generate the card text in the Python pipeline and save it into the JSON (see Q5).
- [ ] The cost line compares **"planned repair now"** with **"unplanned gearbox replacement plus X weeks of lost production"**. Two sliders, both labelled as assumptions on screen: (1) cost of a planned repair now; (2) cost of an unplanned gearbox replacement (crane, parts) plus a weeks-of-downtime slider multiplied by lost production. No sourced figures exist for the repair costs, so any default you set for them is (unverified) and must say "assumption". **[rev]** Compute lost production from real prices instead of a guess (0.8): rated MW (assumption slider) × mean normalised power × day-ahead price. SE4 mean 62.8 EUR/MWh in 2025, 110.9 in 2026, source Rebase / ENTSO-E. That gives roughly 60–100 EUR/h for a 3 MW turbine, so lost production is small per hour and large only through the weeks of downtime. Show the sourced reference "typical downtime per gearbox failure about 37 h (Dao et al. 2025)" next to the downtime slider (0.16).
- [ ] **Don't use** the general-industry per-hour downtime figures (ABB ~$125k/h, Siemens 2024 $36k to $2.3M/h): they describe whole factories, not one turbine. **Don't use** the "100 to 200 million just to stop and look" figure from the interview notes: it has no currency.
- [ ] The card says the AI wrote it ("Written by Claude from the alarm data" or similar) when it did.

### R7. Vibration fault confirmation (stretch, only after R1 to R6)
- [ ] Features: rms, kurtosis, crest factor.
- [ ] NREL GRC: classify healthy vs damaged, with held-out files, and report accuracy as a count ("8 of 10 held-out files correct").
- [ ] Optional: XJTU-SY fault type (inner race, outer race, cage), train on some bearings and test on others.
- [ ] Show the result as its own "Confirm" panel, and say it comes from a test gearbox, not the SCADA turbines.
- [ ] Never commit NREL data or plots that reproduce its raw signals to the repo or the public demo (licence). Summary numbers are fine (unverified whether the licence allows publishing derived results; keep it to accuracy counts).

### R8. Indicative remaining life (stretch, last)
- [ ] Fit a degradation curve to a health indicator. Test on FEMTO test bearings with known failure times and report the error at 50% of life.
- [ ] Run it on the real 50-day turbine high-speed bearing and see whether it predicts the fault before day 50. **[rev]** The fault type and time scale are per the publisher, not in the files (0.17).
- [ ] Show it as a range labelled "indicative". Never as one precise number.

### Not to build (decided)
Streamlit app, load adjustment or "run more aggressively" optimiser, price-based run/stop planner, synthetic data, auth, Supabase tables (unless Q2 changes).

---

## 5. Data

### Where it is
- Private Hugging Face dataset **`Fixathon2026/fixathon-data`** (about 33 GB). Layout `wind_diagnostics/raw/{source}/` (originals, never edit) and `wind_diagnostics/processed/{source}/` (analysis-ready). Until 12 Dec the lab bearing, price and factory data sat under `startstop_wear/`; they were moved to `wind_diagnostics/` unchanged.
- jacob's `hf` CLI is logged in on his Mac (account JacobGrimelton). Download only what you need, for example:
  `hf download Fixathon2026/fixathon-data --repo-type dataset --include "wind_diagnostics/raw/care_edp_farm_a/*" --local-dir data/`
- The local copies on jacob's Mac were deleted after upload, so download again. Put downloads in a git-ignored folder.
- The dataset card says to fetch with `python scripts/data/get_data.py --case wind_diagnostics` from the team's GitHub repo. That script is **not in this repo** (see Q1).

### Sources (all checked on Hugging Face today unless marked)
| Source (path under `wind_diagnostics/raw/`) | What it is | Size | Licence | Use |
|---|---|---|---|---|
| `care_edp_farm_a/Wind Farm A/` | CARE to Compare Wind Farm A = EDP onshore farm, Portugal. 5 turbines (asset ids 0, 10, 11, 13, 21), 22 datasets, 86 columns, 10-min SCADA. | ~36 MB per CSV, 803 MB folder | CC BY-SA 4.0 (Zenodo 15846963) | R1 tuning and development |
| `care_farm_b/` | CARE Wind Farm B, German offshore, 15 datasets, ~257 columns. | ~90 MB per CSV | CC BY-SA 4.0 | R2 blind test |
| `care_farm_c/` | CARE Wind Farm C, German offshore, all 58 datasets, 957 columns, 238 sensors. Has gear oil pressure, oil level, 5 filter clogging indicators, planetary bearing temperatures. `SUBSET_NOTE.md` lists a gearbox/oil shortlist. | ~300 MB per CSV, 17.8 GB | CC BY-SA 4.0 | R2 second check |
| `hss_bearing_field/` | Real 2 MW turbine high-speed-shaft bearing (Bechhoefer / MathWorks): 50 daily `.mat` files (`data-<timestamp>.mat`, vibration + tach merged), 6 s at 97,656 Hz, ending in an inner race fault. **[rev]** Rate and fault type are per the publisher, not in the files (0.17). | ~4.5 MB each | CC BY-NC-SA 4.0 | R7, R8 |
| `nrel_grc_gearbox/` | NREL GRC 750 kW test gearbox vibration: `Healthy.zip` (10 recordings), `Damaged.zip` (10), PDF, licence. **[rev]** Also as CSV under `processed/nrel_grc_gearbox/` (0.18). | 1.4 + 1.5 GB | NREL licence: no redistribution. **Team only.** | R7 |
| `nasa_femto/`, `processed/nasa_femto/femto_snapshots.parquet` | FEMTO/PRONOSTIA, 17 lab bearings run to failure. Snapshot features: horizontal and vertical rms, peak, kurtosis, crest, rpm, load, test-set flag. Also `femto_temperature.parquet`. | 2 MB processed | research use | R8 |
| `xjtu_sy/`, `processed/xjtu_sy/xjtu_snapshots.parquet` | XJTU-SY, 15 lab bearings, failure location known (outer race, inner race, cage). Raw is 6 rar parts. | 0.8 MB processed | research use | R7 fault type |
| `nasa_ims/`, `processed/nasa_ims/ims_snapshots.parquet` | NASA IMS, 3 long run-to-failure tests. | 2 MB snapshots, ~1 GB waveforms | research use | R8 |
| `paderborn_runs/` | Metadata, temperatures, operating conditions, one `.mat`. | small | | not used |
| `processed/prices/day_ahead_SE-SE3.csv`, `..._SE-SE4.csv`, `..._IE.csv` | Rebase day-ahead prices. | ~2.7 MB | | not used now |
| `industrial_assets/`, `uci_steel/`, `opsd/`, `cora_igbt/` | Leftovers from earlier ideas. | | | not used |

Raw vibration Parquet files are long format with a `snapshot` column. Filter on it: `pd.read_parquet(path, filters=[("snapshot", "==", 100)])`.

### CARE file format (read from the files today)
Each `datasets/<event_id>.csv` is one turbine and one event. Separator is `;`. Columns:
- `time_stamp` (10-minute, anonymised dates), `asset_id`, `id` (row id), `train_test` (`train` or `prediction`), `status_type_id`.
- Then `sensor_<n>_avg` and, for some sensors, `_max`, `_min`, `_std`. Some columns are named `wind_speed_<n>_*`, `power_<n>_*`, `reactive_power_<n>_*`.
- `status_type_id`: 0 normal operation, 1 derated, 2 idling, 3 service, 4 downtime, 5 other. The README calls 0 and 2 normal.

`event_info.csv` columns: `asset` (farm A) or `asset_id` (farm B), `event_id`, `event_label` (`anomaly` or `normal`), `event_start`, `event_start_id`, `event_end`, `event_end_id`, `event_description`.

`feature_description.csv` columns: `sensor_name`, `statistics_type`, `description`, `unit`, `is_angle`, `is_counter`. It's encoded so the degree sign shows as `�` in UTF-8; read it as latin-1.

### Farm A events (event_info.csv, verbatim content)
| event_id | asset | label | start | end | description |
|---|---|---|---|---|---|
| 72 | 21 | anomaly | 2023-10-10 08:40 | 2023-10-17 08:40 | Gearbox failure |
| 10 | 10 | anomaly | 2023-10-11 08:40 | 2023-10-18 08:40 | Gearbox failure |
| 51 | 21 | anomaly | 2023-10-06 01:30 | 2023-10-17 16:10 | Gearbox bearings damaged |
| 0 | 0 | anomaly | 2023-08-06 06:10 | 2023-08-20 06:10 | Generator bearing failure |
| 40 | 10 | anomaly | 2022-12-26 00:00 | 2023-01-26 13:00 | Generator bearing failure |
| 68 | 11 | anomaly | 2023-07-28 | 2023-08-11 | Transformer failure |
| 22, 73, 26, 42, 45, 84 | 21, 0, 0, 10, 13, 13 | anomaly | | | Hydraulic group |
| 25, 69, 13, 24, 3, 17, 38, 71, 14, 92 | 11, 11, 21, 0, 10, 10, 13, 0, 13, 11 | normal | | | |

### Farm B events
Anomaly: 53 (asset 6, "Rotor Bearing 2 - Damage"), 27 (asset 7, "Turbine is stopped due to a main bearing damage"), 77 (asset 12, "Turbine is in standstill since 01.08 due to rotorbearing damage."), 34, 7, 19 ("high temperature in transformer cell"). Normal: 83, 52, 21, 2, 23, 87, 74, 86, 82.

### Farm C shortlist (from `SUBSET_NOTE.md`)
Anomaly: 12 (asset 2, oil level error and gear oil supply leakage), 39 (asset 52, gear oil cooler bypass valve), 49 (asset 33, defective coupling between gear oil pump and motor), 9 (asset 55, yaw grease pump defective), 33 (asset 43, blade 3 grease collector missing). Contrast anomalies: 47 (hydraulic), 81 (converter), 30 (pitch). Normals on the same turbines: 36, 54, 41, 88. Farm C has **no** event labelled as gearbox bearing, main bearing or generator bearing damage. Look up the oil and filter sensor names in `care_farm_c/feature_description.csv`.

### Sensors to use
| Role | Farm A | Farm B |
|---|---|---|
| Ambient / outside temp | `sensor_0` Ambient temperature | `sensor_8` Outside temperature |
| Wind speed | `wind_speed_3` Windspeed (`wind_speed_4` is estimated) | `wind_speed_61` Wind speed (also 59, 60, `sensor_6`); which one is best is not decided |
| Power | `power_30` Grid power, kW (`power_29` is possible power) | `power_62` Active power, kW (`power_58` available power) |
| Rotor speed | `sensor_52` Rotor rpm (`sensor_18` generator rpm) | `sensor_25` Rotor speed (`sensor_20` gearbox speed) |
| Gearbox bearing temp | `sensor_11` gearbox bearing on high-speed shaft | `sensor_34` to `sensor_37` gearbox bearing temperatures 1 to 4 |
| Gear oil temp | `sensor_12` oil in gearbox | `sensor_38` oil inlet, `sensor_39` oil tank |
| Main/rotor bearing temp | none | `sensor_51`, `sensor_52` rotor bearing temperatures 1 and 2 |
| Generator bearing temp | `sensor_13` (drive end), `sensor_14` (non-drive end) | `sensor_32`, `sensor_33` |
| Other useful | `sensor_41` hydraulic oil temp, `sensor_43` nacelle temp | |

Note: farm B's `sensor_52` is a rotor bearing temperature, while farm A's `sensor_52` is rotor rpm. Map by description, never by sensor number across farms.

### Example values (farm A dataset 10, first rows, a `train` row with status 4 = downtime)
`time_stamp` 2022-10-09 08:40:00, `asset_id` 10, `train_test` train, `status_type_id` 4, ambient 20.0 °C, wind 2.6 m/s, gearbox HSS bearing (`sensor_11_avg`) 39.0 °C, gear oil (`sensor_12_avg`) 39.0 °C, generator bearings 30.0 and 32.0 °C, generator rpm 203.7, rotor rpm 1.8, `power_30_avg` -0.004. The power values in these idle rows are near zero. **[rev]** Checked: CARE power is normalised 0–1 in farms A, B and C (max 0.98, 1.03, 1.04). Do not convert it to MW.

### Mapping real data to `src/data/types.ts`
`types.ts` is a shared contract the frontend author wrote. Default: **extend it with optional fields** rather than breaking it, and explain the changes in the PR (see Q3).

| Field | Source in real data | Status |
|---|---|---|
| `id` | `"<farm>-<asset_id>-<event_id>"`, for example `a-21-72` | real |
| `name` | "Farm A · Turbine 21" | real (anonymised id) |
| `model` | not in data (anonymised) | show "Not disclosed (anonymised)" |
| `ratedPowerMW` | not given; **[rev]** power is normalised 0–1 in all farms, so it cannot be estimated from the data | "Not disclosed (anonymised)" |
| `position` | not in data | illustrative layout, labelled |
| `operating` | latest row `status_type_id` in {0, 1, 2}, or rotor rpm > 0 | real; exact rule not decided |
| `status` | from the alarm: healthy = no alarm, monitor = residual above 2σ, warning = alarm active, critical = alarm active for several days or the logged fault reached | **mapping not decided**, this is a default |
| `bearingHealth` (0 to 100) | no direct source. Could be derived from the residual z-score | not decided; if used, label "indicative index from temperature residual" |
| `remainingUsefulLifeDays` | only from R8 or residual trend extrapolation | indicative, show as range; otherwise hide |
| `failureModes` | no labels for these modes | replace with a component label (new optional field), see section 2 item 2 |
| `bearingTemperatureC` | the alarming temperature sensor's latest 10-min average | real |
| `vibrationRmsMmS` | none for SCADA turbines | hide or "not measured" |
| `powerOutputMW` | `power_30_avg` (A), `power_62_avg` (B), `power_6_avg` (C): **[rev]** normalised 0–1 (checked, max ≈ 1.0) | show as "% of rated", not MW |
| `windSpeedMS` | `wind_speed_3_avg` (A) / `wind_speed_61_avg` (B) | real |
| `lastInspection`, `nextMaintenance` | none | hide, or derive "inspect by" from the operator card recommendation |
| `healthTrend` | daily (not monthly) residual or index from the pipeline | real, but resolution changes |
| `diagnosis` | operator card text (R6) | real alarm, AI or template wording |

Suggested new optional fields (not decided, default): `farm`, `assetId`, `eventId`, `eventLabel`, `eventDescription`, `component`, `alarm` (start, sensor, peak residual °C, duration days), `leadTimeDays`, `series` (time, measured, predicted, band), `operatorCard` (text, generatedBy, costPlannedEur, costUnplannedEur), `dataSource`.

### What is still mock
Everything in `src/data/turbines.ts`: names, V136-4.2 MW model, Skåne positions, health indices, RUL, failure-mode probabilities, vibration, inspection dates, monthly trends, diagnosis text.

---

## 6. Design and UX

Keep the frontend author's look. Don't restyle.
- Dark theme (`.dark` in `src/index.css`): near-black blue-gray background, **one emerald accent** (`--primary`). Status colours are tokens: `status-healthy` (green), `status-monitor` (blue), `status-warning` (amber), `status-critical` (red/pink). Raw RGB lives only in `src/components/map/map-config.ts`, because deck.gl needs it.
- Fonts: Geist (sans) and Geist Mono for numbers (`font-mono tabular-nums`).
- Panels: `Panel` component, `rounded-2xl`, `bg-card/60`, staggered `enter-up` animation. Floating "glass" bars over the map (`bg-background/75 backdrop-blur-md`). Motion tokens `--ease-snappy` and `--ease-move` only.
- Map: tilted 3D (pitch 60, bearing -20), CARTO dark-matter basemap whose attribution must stay visible, glTF turbines with spinning rotors, status rings, hover tooltip, click to open the detail page.
- Detail page plan from the code comment: parts, sensors and a 3D exploded view using `turbine-parts.glb`. Not required for the hackathon, so build it only if R1 to R6 are done (not decided).

Wording agreed in the chats:
- Plain-language operator recommendations, for example "Gearbox bearing 2 running 6°C hot for 9 days, inspect within 2 weeks".
- Cost line: "planned repair now: about X" vs "unplanned gearbox replacement plus N weeks of lost production: about Y", both marked as assumptions.
- Headline result: **[rev]** use the R5 wording ("days before the end of the logged fault window", "not used for tuning").
- Results as counts, not percentages. Remaining life is "indicative" and a range.
- Be honest on screen about limits: few labelled failures; vibration and SCADA come from different turbines; remaining life is based on lab bearings; no oil particle counts; CARE is curated, so it can't show how common each fault is.
- The pitch positions Windesert against ONYX Insight Cortex and SkySpecs as "open, with the evidence behind every alarm": the drifting signal, the vibration fault and the wear curve side by side. The deck's claim that competitors' models are proprietary is an assumption (unverified).
- UI text is English. Dates use `en-GB` formatting, as in `src/lib/format.ts`.

---

## 7. Team and roles

GitHub usernames (from `AGENTS.md`): `dpiterpaat`, `christianekstrom`, `jacobgrimelton`, `xinbency`.
- **dpiterpaat:** repo maintainer. The only person who reviews and merges PRs (CODEOWNERS `* @dpiterpaat`). Built the dashboard shell (PR #1). Very likely the "teammate who developed the frontend" that jacob mentioned (unverified).
- **jacobgrimelton (jacob):** did the idea research, built the Hugging Face dataset, owns the pitch deck, video and submission. Is moving development to you (Claude Code). Branch names: `jacobgrimelton/<short-task>`.
- **christianekstrom (Christian):** proposed the earlier "industrial energy" and "insulation" ideas. Role in this build not decided.
- **xinbency:** role not decided.
- One teammate wrote the six-step workflow doc (inventory, failure modes, gaps, literature, open-source model, cost terms). Which person is not known. Their cost-terms and per-component labelling ideas were adopted.
- One teammate (she) wrote a paper on battery circularity metrics. Not relevant to this build.

Who owns what between jacob and the frontend author was never stated explicitly. Default: jacob (through you) owns the model pipeline, the generated data files and new panels for alarms, results and operator cards. The frontend author owns the existing pages, layout, map and `src/index.css`. Shared files (`src/App.tsx`, `src/data/types.ts`, `package.json`, `src/index.css`) need small, clearly described changes, per `AGENTS.md`.

The earlier plan split the work into person A (model) and person B (frontend) without names.

---

## 8. Constraints

Rules from this repo (don't break them, even if asked; say so and offer the allowed way):
- Never commit or push to `main`. One branch per task, `jacobgrimelton/<short-task>`. Open a PR into `main`. **Never merge or approve a PR.** Only dpiterpaat merges.
- `npm run build` and `npm run lint` must pass before you push. Check the Vercel preview. If Vercel says "Authorization required", tell jacob; don't work around it.
- Theme tokens only, no hardcoded colours (except `map-config.ts`). shadcn components first. This shadcn is built on **Base UI**: no `asChild`, use `render`. Icons from lucide-react. Data through TanStack Query if it's fetched. Mobile first (375 px and 1280 px). Accessibility rules as in `CLAUDE.md`.
- Don't add auth. Don't edit an existing migration. Don't add a second Supabase client.
- Shared files (`src/App.tsx`, `src/index.css`, `package.json`, `package-lock.json`, `src/integrations/supabase/types.ts`, `supabase/migrations/`) need small changes and a note in the PR. New npm packages only if really needed, listed in the PR.
- No `.env`, API keys or tokens in git. No large files or data dumps.

From the project:
- **Never commit raw data.** Add the download folder (for example `data/`) and any Python virtual environment to `.gitignore`. Only small generated JSON goes into git.
- **NREL GRC data: team use only.** Never in this repo, the Vercel demo or any public link.
- **No synthetic data shown as real.** Mock data must be labelled as demo.
- Claude never handles the Anthropic API key or the Hugging Face token. jacob sets `ANTHROPIC_API_KEY` himself.
- Don't put an API key anywhere a browser can read it (`VITE_*` variables are public).
- Keep the Hugging Face dataset private. Don't change or delete anything in it.
- Use free, open-source libraries (pandas, numpy, scikit-learn, LightGBM, scipy). Cost should stay near zero.
- Time: build until about 16:15, stretch until 16:45, then jacob needs the app frozen for screenshots, the video and submission by **17:45**. Prefer a working, honest core over polish.

---

## 9. Open questions, with the default to use if jacob is unavailable

| # | Question | Default |
|---|---|---|
| Q1 | Where does the Python pipeline live? **[rev]** The team repo is `ChristianEkstrom/Fixathon` (private). | **Decided (Christian):** everything that is built, pipeline included, goes in this repo (Windesert), under `model/` (with `requirements.txt` and a README), on a jacob branch, with no data files. Write outputs to `src/data/generated/`. This repo is public, so check each JSON against 0.11 before committing. |
| Q2 | How does the frontend get model output: static JSON, Supabase, or an API? | Static JSON files imported at build time. No backend, no Supabase. |
| Q3 | Can `src/data/types.ts` change? | Extend with optional fields only, keep existing fields working, describe it in the PR for dpiterpaat. |
| Q4 | Which turbines does the dashboard show? | All farm A datasets with component faults plus their normal datasets, and the farm B and C blind-test events in the results view. One "hero" case for the demo: farm A turbine 21 (events 51 + 72, one failure) or event 10 (gearbox failure), whichever gives the clearest early alarm. |
| Q5 | Operator card: LLM at build time or at runtime? | Build time, in the Python pipeline, saved into the JSON. Template text if no key. The cost slider recalculates in the browser. |
| Q6 | Lead time measured to `event_start` or `event_end`? How CARE defines the failure moment is unverified. | **[rev]** Measure to `event_end`, and flag "alarm before `event_start`" yes/no (0.3). State it on screen. |
| Q7 | Alarm details (gap handling, which statuses count, 2σ "monitor" level). | **[rev]** Decided: see 0.13. Write the choices into the frozen config. |
| Q8 | Status and `bearingHealth` mapping. | As in section 5; label any index as "indicative". |
| Q9 | Map positions. | Keep the existing illustrative layout, with the "layout illustrative" note. |
| Q10 | Build R7/R8 (vibration, RUL)? | Only if R1 to R6 are working by 16:15. Otherwise list them as next steps. |
| Q11 | Which Claude model for the operator card? | Not decided. Use a current Claude model that jacob's key allows. |
| Q12 | Retrain on all data for the demo display? | Yes, after the blind-test numbers are saved. The numbers shown stay the blind-test ones. |
| Q13 | Cost slider defaults. | Two sliders: "planned repair now" and "unplanned gearbox replacement + weeks of lost production" (weeks slider × lost production per week). No sourced defaults exist: pick round placeholder values, mark them (unverified) in code and "assumption" on screen, and tell jacob so he can source them. Don't use the ABB/Siemens per-hour figures. |
| Q14 | Who reviews before 17:45 if dpiterpaat is busy? | Still only dpiterpaat merges. If the PR isn't merged in time, give jacob the Vercel preview link of the branch as the prototype link. |
| Q15 | Team names and roles for the deck's team slide. | Not decided. Leave to jacob. |

---

## 10. Files from the planning project (you can't see them)

### Uploaded by jacob
1. **SKF error page screenshot** (11 Dec): an skf.com "Our apologies, something has gone wrong" page. Context unknown. Not needed.
2. **Hugging Face dataset card screenshot** (12 Dec): shows `Fixathon2026/fixathon-data`, private, 9.84 GB at the time, and the card text about the team GitHub repo and `get_data.py`. The facts are in section 5. Not needed.
3. **Terminal screenshot** (12 Dec): `hf` login succeeded on jacob's Mac. Means the Hugging Face CLI works on his Mac. Not needed.
4. **Claude app screenshot** (12 Dec): progress of the farm B/C upload, plus jacob's question about the NREL report fy12osti/53084. Not needed.

### Project files and documents (summaries)
- **Pitch deck** (Google Slides "Gearbox early warning – Fixathon pitch deck", 7 main slides + 3 appendix, 3 to 4 minutes, Track 2B). Slides: title; problem (fails at least once, fails in the cold, slow to replace, 76% bearing stat); solution (Detect, Confirm, Plan); "Three models, each trained and tested on real failure data"; result placeholders ("[X] days warning", "[X] per year false alarms", "[X]% healthy vs damaged told apart", plus a screenshot of the residual chart with alarm and failure marked); impact (less downtime, lower cost, less material; next step a pilot with one Nordic operator); team placeholders; appendices on data, competitors (ONYX Cortex, SkySpecs) and five limits. **Your R4 and R5 screens feed the result slide**, so make them screenshot-ready. The deck says "false alarms per year"; **it should report false alarms as counts on normal events** (agreed 14:20, 12 Dec), so make the results view show counts and jacob will update the deck. The deck result slide should also use the farms B + C blind-test headline.
- **"hackathon prep" Google Doc**, tabs: ideas list; "software thing" (a teammate's stack notes: Next.js + React, Supabase or Python + FastAPI for ML-heavy work, Vercel; doubts about training ML in a day; Lovable not flexible enough); "hackathon master plan" (interview notes: gearboxes fail at least once, fail when cold, long time to order; main bearing and SKF bearings discussed; current optimisation is price, curtailment at negative prices, wind speed limits, icing; "Could it be run more aggressively if there were better measurements of the bearings?"; "Cost 100-200 million just to stop and look into it", no currency); "Gap analysis" (coverage and limits, reproduced in sections 3, 5 and 6).
- **Teammate's "Workflow overview" Google Doc:** six steps (inventory, failure modes, gaps, literature to produce missing data, open-source model covering all modes, cost terms). **[rev]** Steps 1 to 3 are done, step 4 is partly done, step 5 is met by our own open-source pipeline, and step 6 and per-component labelling were adopted (0.1). The repo copy is `docs/WORKFLOW.md` in `ChristianEkstrom/Fixathon`.
- **`run-or-rest-parameters.md`** and Google Docs for the run-or-rest planner (parameters, PyPSA unit commitment, windpowerlib): superseded by the pivot. Not needed.
- **Idea assessments** (battery second life, maintenance window planner, predictive maintenance, energy source vs lifespan, run-or-rest build plan): superseded. Not needed.
- **`fixathon_dataset_catalogue.csv`:** the organisers' 47-dataset catalogue. Not needed for this build.
- **`build_deck.py` and `gearbox-diagnostics-deck.pptx`:** the script that built the first deck version and its output. Not needed in this repo.

### What jacob should copy into the repo
- **This handoff file**, as `docs/HANDOFF.md` (or point Claude Code at it), so it survives between sessions.
- Nothing else is required. The CARE `event_info.csv` and `feature_description.csv` files are small and CC BY-SA, so you may download them into the git-ignored data folder; their contents are already summarised above. Don't copy any NREL file or uploaded screenshot into the repo.
