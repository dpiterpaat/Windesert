import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RESULTS, type ResultEvent } from "@/data/cases";
import { cn } from "@/lib/utils";

const yes = (on: boolean, tone: string) => (
  <span className={cn("font-medium", on ? tone : "text-muted-foreground")}>{on ? "yes" : "–"}</span>
);

function FaultRow({ e, label }: { e: ResultEvent; label?: string }) {
  const lead = e.alarm?.lead_days_to_end ?? null;
  return (
    <TableRow>
      <TableCell className="font-mono tabular-nums">{label ?? e.key}</TableCell>
      <TableCell className="text-muted-foreground">{e.set}</TableCell>
      <TableCell>{e.component}</TableCell>
      <TableCell>{yes(!!e.alert, "text-status-warning")}</TableCell>
      <TableCell>{yes(!!e.alarm, "text-status-critical")}</TableCell>
      <TableCell className="font-mono tabular-nums">{lead == null ? "–" : `${lead} d`}</TableCell>
      <TableCell className="text-muted-foreground">{(e.alarm ?? e.alert)?.sensor ?? "–"}</TableCell>
    </TableRow>
  );
}

/** Blind-test result: counts, not percentages. Fits one screen at 1280 px for the deck. */
export function ResultsPanel() {
  const { blind, tuning, events } = RESULTS;
  const a = blind.alarm;
  const al = blind.alert;
  const farms = RESULTS.blindFarms.join(" and ");
  const blindFaults = events.filter((e) => e.set === "blind test" && e.role === "fault");
  // Farm A 51 and 72 are one failure: show one row for the group.
  const seen = new Set<string>();
  const tuningFaults = events.filter((e) => {
    if (e.set !== "tuning" || e.role !== "fault") return false;
    const k = e.group ?? e.key;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return (
    <section
      aria-label="Blind test result"
      className="enter-up flex flex-col gap-3 rounded-2xl border border-border bg-card/60 p-4"
    >
      <header className="flex flex-col gap-1.5">
        <h2 className="text-base font-semibold tracking-tight">Blind test result</h2>
        <p className="text-sm text-pretty">
          Tuned on farm A, tested on farms {farms}, which were not used for tuning: at the alert level the model
          caught <b className="font-mono tabular-nums">{al.caught} of {al.faults_total}</b> real component faults
          {al.mean_lead_days_to_end != null && (
            <>
              , on average <b className="font-mono tabular-nums">{al.mean_lead_days_to_end} days</b> before the end
              of the logged fault window
            </>
          )}
          , with <b className="font-mono tabular-nums">{al.false_alarms} false alerts</b> on {al.normal_total} normal
          periods (and {al.contrast_alarms} alerts on {al.contrast_total} unrelated faults).
        </p>
        <p className="text-sm text-pretty text-muted-foreground">
          At the stricter alarm level it caught <b className="font-mono text-foreground tabular-nums">{a.caught} of {a.faults_total}</b>{" "}
          faults
          {a.mean_lead_days_to_end != null && (
            <>
              , on average <b className="font-mono tabular-nums">{a.mean_lead_days_to_end} days</b> before the end of
              the logged fault window
            </>
          )}
          , with <b className="font-mono tabular-nums">{a.false_alarms} false alarms</b> on {a.normal_total} normal
          periods (and {a.contrast_alarms} alarms on {a.contrast_total} unrelated faults).
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
        {[
          ["Alarm (3σ, 24 h): caught", `${a.caught} / ${a.faults_total}`, "text-status-critical"],
          ["Alarm: false alarms", `${a.false_alarms} / ${a.normal_total}`, "text-foreground"],
          ["Alert (2σ, 6 h): caught", `${blind.alert.caught} / ${blind.alert.faults_total}`, "text-status-warning"],
          ["Alert: false alerts", `${blind.alert.false_alarms} / ${blind.alert.normal_total}`, "text-foreground"],
        ].map(([label, value, tone]) => (
          <div key={label} className="rounded-md border border-border p-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn("mt-0.5 font-mono text-lg font-semibold tabular-nums", tone)}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="overflow-x-auto">
        <Table className="text-xs">
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Set</TableHead>
              <TableHead>Logged component</TableHead>
              <TableHead>Alert</TableHead>
              <TableHead>Alarm</TableHead>
              <TableHead>Days before end of window</TableHead>
              <TableHead>Sensor that fired first</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {blindFaults.map((e) => (
              <FaultRow key={e.key} e={e} />
            ))}
            {tuningFaults.map((e) => (
              <FaultRow
                key={e.key}
                e={e}
                label={
                  e.group
                    ? events.filter((x) => x.group === e.group).map((x) => x.key).sort().join(" + ")
                    : undefined
                }
              />
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-1 text-[11px] text-pretty text-muted-foreground">
        <li>
          Farm A tuning: {tuning.alarm.caught} of {tuning.alarm.faults_total} failures caught (A51 and A72 are one
          failure), {tuning.alarm.false_alarms} alarms and {tuning.alert.false_alarms} alerts on{" "}
          {tuning.alarm.normal_total} normal periods. The farm A gearbox fault windows are all downtime, so the
          temperatures could not show them. The rule was frozen unchanged ({RESULTS.frozenAt}) before farms B and C
          were run, and run once.
        </li>
        <li>
          Caught = the rule fired between the start of the prediction rows and the end of the logged fault window.
          CARE has at most 0–3 days of data before a logged fault starts, so lead time is counted to the end of the
          window. Whether that end is the stop or the repair is not documented.
        </li>
        <li>
          Few events: {a.faults_total} blind-test faults, 4 tuning failures. CARE events are hand-picked, so a real
          fleet's false-alarm rate would differ. Farm B targets are rotor bearing temperatures, which farm A has no
          sensor for. Farm C uses oil level, oil pressure and pump currents (SCADA proxies). Farms B and C were
          inspected in an earlier exploratory check, but not used for tuning. Only 4 farm C normal periods were
          tested, and farm C's unrelated faults were not run. The farm C sensors were chosen after the rule was
          frozen, by description (oil level, oil pressure, oil pump currents, oil and planetary bearing
          temperatures), before farm C was run. The alert level fires on most periods, so it does not yet separate
          faults from normal operation.
        </li>
        <li>
          Not observable with these sensors (next steps): bearing hardening / white etching cracks, abrasion from
          contaminated oil (needs an oil wear-particle sensor), electrical erosion (shaft voltage), main bearing in
          farms A and C.
        </li>
        <li>
          Model: {RESULTS.model} normal-behaviour model per turbine and sensor. Data: CARE to Compare wind farm
          SCADA dataset (Zenodo record 15846963), CC BY-SA 4.0.
        </li>
      </ul>
    </section>
  );
}
