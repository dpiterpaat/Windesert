import { useNavigate } from "react-router-dom";
import { FailureModesPanel } from "@/components/dashboard/FailureModesPanel";
import { FleetStatusPanel } from "@/components/dashboard/FleetStatusPanel";
import { HealthTrendPanel } from "@/components/dashboard/HealthTrendPanel";
import { MaintenancePanel } from "@/components/dashboard/MaintenancePanel";
import { MapHeader } from "@/components/dashboard/MapHeader";
import { AppShell } from "@/components/layout/AppShell";
import { TurbineMap } from "@/components/map/TurbineMap";
import { turbines } from "@/data/turbines";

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
        </section>

        {/* Overview cards: the remaining 30% */}
        <section
          aria-label="Fleet overview"
          className="grid flex-1 grid-cols-1 gap-3 p-3 md:grid-cols-2 xl:h-[30svh] xl:min-h-[250px] xl:grid-cols-4 [&>*]:min-h-[220px] xl:[&>*]:min-h-0"
        >
          <FleetStatusPanel turbines={turbines} index={0} />
          <HealthTrendPanel turbines={turbines} index={1} />
          <FailureModesPanel turbines={turbines} index={2} />
          <MaintenancePanel turbines={turbines} index={3} />
        </section>
      </div>
    </AppShell>
  );
}
