import { useNavigate } from "react-router-dom";
import { AlarmList } from "@/components/dashboard/AlarmList";
import { StatusBar } from "@/components/dashboard/StatusBar";
import { AppShell } from "@/components/layout/AppShell";
import { TurbineMap } from "@/components/map/TurbineMap";
import { turbines } from "@/data/turbines";

export default function Dashboard() {
  const navigate = useNavigate();

  return (
    <AppShell>
      <div className="flex min-h-svh flex-col xl:h-svh">
        <StatusBar turbines={turbines} />

        {/* Overview: map with alarm-colored turbines, and the active alarm list beside it */}
        <div className="flex flex-1 flex-col xl:min-h-0 xl:flex-row">
          <AlarmList
            turbines={turbines}
            className="border-b border-border xl:order-2 xl:w-[400px] xl:shrink-0 xl:border-b-0 xl:border-l"
          />
          <section aria-label="Wind farm map" className="relative h-[60svh] min-h-[420px] w-full xl:h-auto xl:min-w-0 xl:flex-1">
            <TurbineMap turbines={turbines} onSelect={(t) => navigate(`/turbines/${t.id}`)} />
          </section>
        </div>
      </div>
    </AppShell>
  );
}
