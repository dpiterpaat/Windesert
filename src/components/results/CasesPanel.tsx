import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Panel } from "@/components/dashboard/Panel";
import type { Turbine } from "@/data/types";
import { STATUS_CLASSES } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Farm A case studies: logged event and what the model said. */
export function CasesPanel({ turbines, index }: { turbines: Turbine[]; index?: number }) {
  return (
    <Panel title="Case studies (farm A, tuning set)" aside="real CARE events" index={index}>
      <ul className="flex h-full flex-col gap-1">
        {turbines.map((t) => {
          const c = t.caseStudy!;
          const s = STATUS_CLASSES[t.status];
          const said = c.alarm
            ? "Alarm"
            : c.alert
              ? c.eventLabel === "normal" ? "Alert (false alert)" : "Alert"
              : c.eventLabel === "anomaly" ? "No alert (missed)" : "No alert";
          return (
            <li key={t.id} className="flex flex-1">
              <Link
                to={`/turbines/${t.id}`}
                className="group flex w-full items-center gap-2.5 rounded-md px-1.5 py-1 transition-[background-color] duration-150 hover:bg-accent"
              >
                <span className={cn("size-2 shrink-0 rounded-full", s.dot)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{t.name}</div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    Logged: {c.eventDescription} · Model: {said}
                  </div>
                </div>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
