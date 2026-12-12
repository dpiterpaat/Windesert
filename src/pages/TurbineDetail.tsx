import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Box, CircleCheck, PenTool, TriangleAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MaintenanceIntervals } from "@/components/turbine/MaintenanceIntervals";
import { VibrationCheck } from "@/components/turbine/VibrationCheck";
import { TurbineBreakdown } from "@/components/turbine/TurbineBreakdown";
import { FAILURE_MODE_LABELS, STATUS_META, getTurbine } from "@/data/turbines";
import type { Turbine } from "@/data/types";
import {
  ALARM_PRIORITY,
  STATUS_CLASSES,
  alarmComponent,
  formatDays,
  formatPercent,
  formatShortDate,
  isAlarm,
  nextAction,
  topFailureMode,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/** Alarm banner: the first thing the operator reads. Gray and short when there is no alarm. */
function AlarmBanner({ turbine }: { turbine: Turbine }) {
  if (!isAlarm(turbine)) {
    return (
      <div className="flex items-center gap-2.5 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        <CircleCheck className="size-4 shrink-0" strokeWidth={1.75} />
        No alarm. {STATUS_META[turbine.status].description}.
      </div>
    );
  }
  const c = STATUS_CLASSES[turbine.status];
  const priority = ALARM_PRIORITY[turbine.status as "critical" | "warning"];
  const top = topFailureMode(turbine);
  return (
    <div role="alert" className={cn("flex overflow-hidden rounded-md border bg-card", c.border)}>
      <span aria-hidden className={cn("w-1.5 shrink-0", c.bg)} />
      <div className="flex flex-1 flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <TriangleAlert className={cn("size-4", c.text)} strokeWidth={2} />
            <span className={cn("rounded-sm px-1.5 py-0.5 font-mono text-[11px] font-bold text-background", c.bg)}>
              {priority.code} {priority.label.toUpperCase()}
            </span>
            <span className="text-base font-semibold">{nextAction(turbine)}</span>
          </div>
          <p className="text-sm text-pretty text-muted-foreground">
            {turbine.diagnosis}
            {/* The vibration model does not name a failure mode, so the mock one is not shown with it. */}
            {!turbine.vibrationCheck &&
              ` Most likely cause: ${FAILURE_MODE_LABELS[top.mode].toLowerCase()} (${formatPercent(top.probability)}).`}
          </p>
        </div>
        <dl className="flex shrink-0 gap-6">
          <div>
            <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">Remaining life</dt>
            <dd className={cn("font-mono text-xl font-bold tabular-nums", c.text)}>
              {/* The vibration model has no history, so it gives no remaining life. */}
              {turbine.vibrationCheck ? "n/a" : formatDays(turbine.remainingUsefulLifeDays)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">Due</dt>
            <dd className="font-mono text-xl font-bold tabular-nums">{formatShortDate(turbine.nextMaintenance)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

export default function TurbineDetail() {
  const { id = "" } = useParams();
  const turbine = getTurbine(id);

  return (
    <AppShell>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 p-4 sm:p-6">
        <Link to="/" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit")}>
          <ArrowLeft /> Overview
        </Link>
        {!turbine ? (
          <h1 className="text-2xl font-semibold">Turbine not found</h1>
        ) : (
          <>
            <header className="enter-up flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="text-xl font-semibold tracking-tight">{turbine.name}</h1>
                <span className="text-sm text-muted-foreground">
                  {turbine.model} · {turbine.operating ? "Running" : "Stopped"}
                </span>
              </div>
              <AlarmBanner turbine={turbine} />
              {/* Process values: gray unless the turbine is in alarm */}
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-4">
                {[
                  ["Main bearing health", `${turbine.bearingHealth}/100`],
                  ["Bearing temperature", `${turbine.bearingTemperatureC.toFixed(1)} °C`],
                  ["Bearing vibration", `${turbine.vibrationRmsMmS.toFixed(1)} mm/s`],
                  ["Power output", `${turbine.powerOutputMW.toFixed(1)} MW`],
                ].map(([label, value], i) => (
                  <div key={label} className="bg-card px-4 py-3">
                    <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">{label}</dt>
                    <dd
                      className={cn(
                        "mt-0.5 font-mono text-lg font-semibold tabular-nums",
                        // The first three tiles are main bearing values: colored only for a main bearing alarm.
                        i < 3 &&
                          isAlarm(turbine) &&
                          alarmComponent(turbine) === "main-bearing" &&
                          STATUS_CLASSES[turbine.status].text,
                      )}
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </header>

            <VibrationCheck turbine={turbine} />

            <MaintenanceIntervals turbine={turbine} />

            <Tabs defaultValue="2d" className="gap-4">
              <TabsList aria-label="Turbine views">
                <TabsTrigger value="2d" className="px-3">
                  <PenTool strokeWidth={1.75} /> Process diagram
                </TabsTrigger>
                <TabsTrigger value="3d" className="px-3">
                  <Box strokeWidth={1.75} /> 3D model
                </TabsTrigger>
              </TabsList>
              <TabsContent value="2d">
                <TurbineBreakdown turbine={turbine} view="2d" />
              </TabsContent>
              <TabsContent value="3d">
                <TurbineBreakdown turbine={turbine} view="3d" />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </AppShell>
  );
}
