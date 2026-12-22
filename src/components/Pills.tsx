import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function ZonaPill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground",
        className,
      )}
    >
      <span
        className="size-2 shrink-0 rounded-full bg-live shadow-[0_0_8px_var(--live)]"
        aria-hidden
      />
      <span className="truncate">{children}</span>
    </span>
  );
}

export function TopBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-sun px-2.5 py-1 text-xs font-bold text-primary dark:text-primary-foreground">
      ★ Top 24h
    </span>
  );
}

export function Chip({
  ativo,
  children,
  onClick,
}: {
  ativo: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={cn(
        "shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-transform active:scale-95",
        ativo
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-foreground hover:border-foreground/50",
      )}
    >
      {children}
    </button>
  );
}
