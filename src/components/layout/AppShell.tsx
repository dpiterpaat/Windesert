import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell,
  BrainCircuit,
  Map as MapIcon,
  Settings,
  Wind,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  icon: LucideIcon;
  to?: string;
}

const NAV: NavItem[] = [
  { label: "Fleet map", icon: MapIcon, to: "/" },
  { label: "Alerts (coming soon)", icon: Bell },
  { label: "Maintenance (coming soon)", icon: Wrench },
  { label: "AI models (coming soon)", icon: BrainCircuit },
];

function RailButton({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  const className = cn(
    "relative flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-[color,background-color] duration-150",
    "hover:bg-accent hover:text-foreground",
    active && "bg-accent text-primary ring-1 ring-primary/25",
    !item.to && "cursor-default opacity-60 hover:bg-transparent hover:text-muted-foreground",
  );
  const content = (
    <>
      <Icon className="size-4" strokeWidth={1.75} />
      {active && (
        <span className="absolute top-1.5 -right-0.5 size-1.5 rounded-full bg-primary" />
      )}
    </>
  );

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          item.to ? (
            <Link to={item.to} aria-label={item.label} className={className} />
          ) : (
            <span role="img" aria-label={item.label} className={className} />
          )
        }
      >
        {content}
      </TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const onMapSection = pathname === "/" || pathname.startsWith("/turbines");

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <aside
        aria-label="Main navigation"
        className="sticky top-0 flex h-svh w-14 shrink-0 flex-col items-center justify-between border-r border-border bg-surface py-4"
      >
        <div className="flex flex-col items-center gap-6">
          <Link
            to="/"
            aria-label="Windesert home"
            className="group flex size-9 items-center justify-center rounded-xl border border-border bg-card text-primary"
          >
            <Wind className="size-5" strokeWidth={1.75} />
          </Link>
          <nav className="flex flex-col items-center gap-2">
            {NAV.map((item) => (
              <RailButton
                key={item.label}
                item={item}
                active={item.to === "/" && onMapSection}
              />
            ))}
          </nav>
        </div>
        <div className="flex flex-col items-center gap-3">
          <RailButton item={{ label: "Settings (coming soon)", icon: Settings }} active={false} />
          <div
            aria-label="Signed in as demo user"
            className="flex size-7 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold"
          >
            WD
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
