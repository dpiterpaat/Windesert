import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelProps {
  title: string;
  /** Small text or control on the right of the title */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Position in the staggered entrance (0, 1, 2...) */
  index?: number;
}

// Radius rule: inner rows use rounded-md (8px) inside p-2.5 (10px), so the panel is 18px (rounded-2xl).
export function Panel({ title, aside, children, className, index = 0 }: PanelProps) {
  return (
    <section
      aria-label={title}
      style={{ "--enter-delay": `${index * 80}ms` } as CSSProperties}
      className={cn(
        "enter-up flex min-h-0 flex-col rounded-2xl border border-border bg-card/60 p-2.5",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-2 px-1.5 pt-0.5 pb-2">
        <h2 className="text-[13px] font-medium tracking-tight">{title}</h2>
        {aside && <div className="text-[11px] text-muted-foreground">{aside}</div>}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}
