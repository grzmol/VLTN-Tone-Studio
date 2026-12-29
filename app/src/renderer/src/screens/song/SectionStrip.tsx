import { useMemo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatTime } from "@/song/stems/mix";
import { usePlaybackClock } from "@/song/performance/playback-clock";
import { useSession, type PerformanceSession, type SessionState } from "@/song/performance/session";
import { sectionIndexAt, sortedSections, type Section } from "@/song/performance/sections";

/**
 * The sentence under the strip: what is armed, or what is decided and when it lands. Pure, so the wording can be tested.
 * `position` is the song time now, in seconds.
 */
export function sectionStatus(
  sections: readonly Section[],
  live: SessionState["sectionLive"],
  next: SessionState["sectionNext"],
  position: number,
): string {
  const ordered = sortedSections(sections);
  const current = ordered[sectionIndexAt(ordered, position)];
  const name = (id: string | null) => ordered.find((s) => s.id === id)?.name ?? "";
  const countdown = (at: number) => `${formatTime(at)} (in ${Math.max(0, at - position).toFixed(1)} s)`;
  if (next?.kind === "pause") return `Pauses at ${countdown(next.at)}.`;
  if (next?.kind === "jump") return `Jumps to ${name(next.target) || "the next section"} at ${countdown(next.at)}.`;
  if (live.jump) {
    const landing = current ? `at the end of ${current.name}` : "at the next section start";
    return `${name(live.jump)} is armed. It lands ${landing}. Tap Cancel jump to stop it.`;
  }
  return "";
}

/** The status line. It reads the playback clock on its own, so the section buttons do not re-render every frame. */
function SectionStatus({ session }: { session: PerformanceSession }) {
  const sections = useSession(session, (s) => s.sections);
  const live = useSession(session, (s) => s.sectionLive);
  const next = useSession(session, (s) => s.sectionNext);
  const position = usePlaybackClock((s) => Math.round(s.position * 10) / 10);
  const text = sectionStatus(sections, live, next, position);
  return text ? <p role="status">{text}</p> : null;
}

/**
 * The section buttons: along the timeline of the Song transport when `duration` is given (with the seek bar as `children`), and as large
 * buttons in place of the seek bar in Stage. A tap arms a jump to the section for the next boundary; a double tap jumps now. While stopped
 * a tap moves the playhead to the section's start.
 */
export function SectionStrip({
  session,
  onSaveDefaults,
  duration,
  children,
}: {
  session: PerformanceSession;
  onSaveDefaults?: () => void;
  duration?: number;
  children?: ReactNode;
}) {
  const sections = useSession(session, (s) => s.sections);
  const live = useSession(session, (s) => s.sectionLive);
  const ordered = useMemo(() => sortedSections(sections), [sections]);
  const current = usePlaybackClock((s) => sectionIndexAt(ordered, s.position));
  if (!ordered.length) return <>{children}</>;
  const playing = ordered[current];
  const looping = !!playing && (live.loop === playing.id || (playing.mode === "loop" && !live.released.includes(playing.id)));
  const isTimeline = !!duration;
  return (
    <div aria-label="Song sections" className={cn("flex min-w-0 flex-col", isTimeline ? "gap-1" : "gap-2")}>
      <div className={isTimeline ? "relative h-7" : "flex flex-wrap gap-2"}>
        {ordered.map((section, i) => {
          const armed = live.jump === section.id;
          return (
            <Button
              key={section.id}
              size="sm"
              variant={i === current ? "default" : "outline"}
              aria-pressed={i === current}
              aria-label={`${section.name}, ${formatTime(section.start)} to ${formatTime(section.end)}${armed ? ", jump armed" : ""}`}
              title={isTimeline ? section.name : undefined}
              className={cn(
                "border-seam-strong",
                isTimeline ? "absolute inset-y-0 h-7 min-w-0 justify-start overflow-hidden rounded-xs border-t-2 px-1.5 text-xs" : "min-w-24 border-b-4",
                armed && "outline-2 outline-led-warn",
              )}
              style={{
                [isTimeline ? "borderTopColor" : "borderBottomColor"]: section.color ?? "var(--seam-strong)",
                ...(isTimeline && { left: `${(section.start / duration) * 100}%`, width: `calc(${((Math.min(section.end, duration) - section.start) / duration) * 100}% - 2px)` }),
              }}
              onClick={() => session.tapSection(section.id)}
              onDoubleClick={() => session.jumpSectionNow(section.id)}
            >
              <span className="truncate">
                {section.name}
                {armed ? " (armed)" : ""}
              </span>
            </Button>
          );
        })}
      </div>
      {children}
      <div className={cn("flex flex-wrap items-center gap-2", isTimeline && "min-h-6 text-xs text-silkscreen-3")}>
        {playing &&
          (looping ? (
            <Button variant={isTimeline ? "ghost" : "outline"} size={isTimeline ? "xs" : "sm"} onClick={session.releaseSectionLoop}>
              Exit loop
            </Button>
          ) : (
            <Button variant={isTimeline ? "ghost" : "outline"} size={isTimeline ? "xs" : "sm"} onClick={() => session.toggleSectionLoop(playing.id)}>
              Loop {playing.name}
            </Button>
          ))}
        {live.jump && (
          <Button variant="outline" size={isTimeline ? "xs" : "sm"} onClick={session.cancelSectionJump}>
            Cancel jump
          </Button>
        )}
        {onSaveDefaults && (
          <Button
            variant={isTimeline ? "ghost" : "outline"}
            size={isTimeline ? "xs" : "sm"}
            title="Save the loops chosen now as the sections' own"
            onClick={onSaveDefaults}
          >
            Save as default
          </Button>
        )}
        <SectionStatus session={session} />
      </div>
    </div>
  );
}
