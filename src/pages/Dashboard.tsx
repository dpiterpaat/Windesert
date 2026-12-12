import { useNavigate } from "react-router-dom";
import { FleetStatusPanel } from "@/components/dashboard/FleetStatusPanel";
import { MapHeader } from "@/components/dashboard/MapHeader";
import { AppShell } from "@/components/layout/AppShell";
import { TurbineMap } from "@/components/map/TurbineMap";
import { CasesPanel } from "@/components/results/CasesPanel";
import { ResultsPanel } from "@/components/results/ResultsPanel";
import { caseTurbines } from "@/data/cases";

// Real CARE case studies replace the mock farm. The health trend and failure-mode panels are hidden:
// the data has no failure-mode labels, vibration or remaining-life numbers.
const turbines = caseTurbines;

export default function Dashboard() {
  const navigate = useNavigate();

  return (
    <AppShell>
      <div className="flex min-h-svh flex-col">
        {/* Map: full width, 70% of the screen height */}
        <section aria-label="Wind farm map" className="relative h-[70svh] min-h-[420px] w-full">
          <TurbineMap
            turbines={turbines}
            onSelect={(t) => navigate(`/turbines/${t.id}`)}
          />
          <MapHeader turbines={turbines} className="absolute inset-x-3 top-3 z-10" />
          <p className="pointer-events-none absolute top-[10.5rem] left-3 z-10 sm:top-[4.75rem] max-w-[70%] rounded-md bg-background/75 px-2 py-1 text-[11px] text-muted-foreground backdrop-blur-md">
            Layout illustrative. CARE data is anonymised, so real locations are unknown.
          </p>
        </section>

        <section
          aria-label="Fleet overview"
          className="grid flex-1 grid-cols-1 gap-3 p-3 md:grid-cols-2 [&>*]:min-h-[220px]"
        >
          <FleetStatusPanel turbines={turbines} index={0} />
          <CasesPanel turbines={turbines} index={1} />
        </section>
        <div className="px-3 pb-3">
          <ResultsPanel />
        </div>
      </div>
    </AppShell>
  );
}
