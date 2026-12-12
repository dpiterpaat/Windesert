// Temporary detail page so clicking a turbine works. The full detail page is the next task.
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { buttonVariants } from "@/components/ui/button";
import { FAILURE_MODE_LABELS, STATUS_META, getTurbine } from "@/data/turbines";
import { STATUS_CLASSES, formatDays, formatPercent, topFailureMode } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function TurbineDetail() {
  const { id = "" } = useParams();
  const turbine = getTurbine(id);

  return (
    <AppShell>
      <div className="enter-up mx-auto flex max-w-5xl flex-col gap-4 p-6">
        <Link to="/" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-fit")}>
          <ArrowLeft /> Back to map
        </Link>
        {!turbine ? (
          <h1 className="text-2xl font-semibold">Turbine not found</h1>
        ) : (
          <>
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
            <p className="text-sm text-muted-foreground">{turbine.diagnosis}</p>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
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
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="mt-1 font-mono text-lg font-semibold">{value}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Parts, sensors and the 3D exploded view come in the next step.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}
