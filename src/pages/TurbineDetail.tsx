import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Box, PenTool } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TurbineBreakdown } from "@/components/turbine/TurbineBreakdown";
import { FAILURE_MODE_LABELS, STATUS_META, getTurbine } from "@/data/turbines";
import { STATUS_CLASSES, formatDays, formatPercent, topFailureMode } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function TurbineDetail() {
  const { id = "" } = useParams();
  const turbine = getTurbine(id);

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
            </header>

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
          </>
        )}
      </div>
    </AppShell>
  );
}
