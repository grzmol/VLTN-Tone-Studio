import { memo, useEffect, useRef, useState } from "react";
import { GearFor } from "@/components/gear";
import { SCENES } from "@/components/gear/scenes";
import { cn } from "@/lib/utils";
import { coverGear } from "./cover-gear";
import type { PresetSummary, SummaryBlock } from "./preset-summary";

/** True once the element came near the visible part of its scroller: a library has up to 256 covers. */
function useSeen() {
  const ref = useRef<HTMLSpanElement>(null);
  const [isSeen, setSeen] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (isSeen || !ref.current) return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: "300px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [isSeen]);
  return { ref, isSeen };
}

const SHADOW = "drop-shadow-[0_0.6cqmin_1cqmin_rgb(0_0_0/0.55)]";

/** The preset's own gear on a stage. Decorative: the text beside it names the amp. */
export const PresetCover = memo(function PresetCover({ summary, note, className }: { summary: Pick<PresetSummary, "device" | "blocks"> | null; note?: string; className?: string }) {
  const { ref, isSeen } = useSeen();
  const gear = summary && isSeen ? coverGear(summary) : null;
  const pedal = (b: SummaryBlock | undefined) => b && <GearFor block={b} className={cn("mb-[-2cqmin] w-[19cqmin] flex-none", SHADOW)} />;
  return (
    <span ref={ref} aria-hidden={summary ? true : undefined} className={cn("relative block overflow-hidden bg-[#19191c] [container-type:size]", className)}>
      {gear ? (
        <span className="absolute inset-0 flex items-end justify-center gap-[5cqmin] bg-cover bg-bottom pb-[8cqmin]" style={{ backgroundImage: `url(${SCENES[gear.scene].url})` }}>
          {pedal(gear.pedals[0])}
          <span className="flex flex-none flex-col items-center">
            {gear.capture && <GearFor block={gear.capture} className={cn("relative z-[1]", gear.cab ? "-mb-[2cqmin] w-[24cqmin]" : "w-[44cqmin]", SHADOW)} />}
            {gear.amp && <GearFor block={gear.amp} className={cn("relative z-[1] -mb-[2cqmin] w-[54cqmin]", SHADOW)} />}
            {gear.cab && <GearFor block={gear.cab} className={cn("w-[48cqmin]", SHADOW)} />}
          </span>
          {pedal(gear.pedals[1])}
        </span>
      ) : (
        !summary && note && <span className="absolute inset-0 grid place-items-center px-3 text-center text-xs text-silkscreen-3">{note}</span>
      )}
    </span>
  );
});
