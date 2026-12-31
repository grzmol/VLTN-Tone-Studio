import type { ReactNode } from "react";
import { EllipsisIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The controls a row has no room for, folded under a "more" button. They stay in the page, so a playing song keeps their state. */
export function MoreActions({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <details className="group/more contents [&::details-content]:order-last [&::details-content]:basis-full [&:not([open])::details-content]:hidden">
      <summary
        aria-label={label}
        title={label}
        className="grid size-8 shrink-0 cursor-pointer list-none place-items-center rounded-button text-silkscreen-3 transition-colors hover:bg-secondary hover:text-silkscreen group-open/more:bg-secondary group-open/more:text-silkscreen [&::-webkit-details-marker]:hidden"
      >
        <EllipsisIcon aria-hidden className="size-4" />
      </summary>
      <div className={cn("flex flex-wrap items-center gap-2 pt-1", className)}>{children}</div>
    </details>
  );
}
