import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Box, PenTool } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MeasuredChart } from "@/components/results/MeasuredChart";
import { OperatorCard } from "@/components/results/OperatorCard";
import { TurbineBreakdown } from "@/components/turbine/TurbineBreakdown";
import { getCaseTurbine } from "@/data/cases";
import { FAILURE_MODE_LABELS, STATUS_META, getTurbine } from "@/data/turbines";
import { STATUS_CLASSES, formatDays, formatPercent, topFailureMode } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function TurbineDetail() {
  const { id = "" } = useParams();
  const turbine = getCaseTurbine(id) ?? getTurbine(id);
  const c = turbine?.caseStudy;

  return (
    <AppShell>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 p-4 sm:p-6">
        <Link to="/" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit")}>
          <ArrowLeft /> Back to map
        </Link>
        {!turbine ? (
          <h1 className="text-2xl font-semibold">Turbine not found</h1>
        ) : (
          <>
            <header className="enter-up flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-semibold tracking-tight">{turbine.name}</h1>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                      STATUS_CLASSES[turbine.status].border,
                      STATUS_CLASSES[turbine.status].text,
                    )}
                  >
                    {STATUS_META[turbine.status].label}
                  </span>
                  <span className="text-sm text-muted-foreground">{turbine.model}</span>
                </div>
                <p className="text-sm text-pretty text-muted-foreground">{turbine.diagnosis}</p>
              </div>
              {c ? (
                <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    ["Logged event", c.eventDescription],
                    ["Model result", c.alarm ? "Alarm (3σ, 24 h)" : c.alert ? "Alert (2σ, 6 h)" : "No alert"],
                    ["Peak 10-min residual", c.peakResidualC == null ? "–" : `${c.peakResidualC.toFixed(1)} °C`],
                    ["Downtime in fault window", c.eventLabel === "anomaly" ? `${Math.round(c.downtimeShareInWindow * 100)}%` : "–"],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-border bg-card/60 p-4">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="mt-1 text-sm font-semibold text-pretty">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  ["Main bearing health", `${turbine.bearingHealth}/100`],
                  ["Remaining useful life", formatDays(turbine.remainingUsefulLifeDays)],
                  [
                    "Top failure mode",
                    `${FAILURE_MODE_LABELS[topFailureMode(turbine).mode]} ${formatPercent(topFailureMode(turbine).probability)}`,
                  ],
                  ["Bearing temperature", `${turbine.bearingTemperatureC} °C`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-border bg-card/60 p-4">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 font-mono text-lg font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              )}
            </header>

            {c && (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
                <section aria-label="Measured vs predicted" className="flex flex-col gap-3 rounded-2xl border border-border bg-card/60 p-4">
                  <h2 className="text-base font-semibold tracking-tight">Measured vs predicted: {c.sensor}</h2>
                  <MeasuredChart c={c} />
                </section>
                <OperatorCard c={c} />
              </div>
            )}

            {!c && (
            <Tabs defaultValue="3d" className="gap-4">
              <TabsList aria-label="Turbine views">
                <TabsTrigger value="3d" className="px-3">
                  <Box strokeWidth={1.75} /> 3D model
                </TabsTrigger>
                <TabsTrigger value="2d" className="px-3">
                  <PenTool strokeWidth={1.75} /> 2D diagram
                </TabsTrigger>
              </TabsList>
              <TabsContent value="3d">
                <TurbineBreakdown turbine={turbine} view="3d" />
              </TabsContent>
              <TabsContent value="2d">
                <TurbineBreakdown turbine={turbine} view="2d" />
              </TabsContent>
            </Tabs>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
