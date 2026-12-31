import type { LucideIcon } from "lucide-react";
import { AudioLines, AudioWaveform, Cable, LibraryBig, ListMusic, Settings2, Usb } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNav, type Screen } from "@/state/nav";

const ITEMS: { screen: Screen; label: string; icon: LucideIcon }[] = [
  { screen: "rig", label: "Rig", icon: Cable },
  { screen: "library", label: "Library", icon: LibraryBig },
  { screen: "setlist", label: "Setlist", icon: ListMusic },
  { screen: "tones", label: "Tones", icon: AudioWaveform },
  { screen: "device", label: "Device", icon: Usb },
  { screen: "song", label: "Song", icon: AudioLines },
];

/**
 * The main menu. The capture editor is reached from Tones, so it highlights
 * Tones; Device › Settings highlights Settings.
 */
export function Rail() {
  const screen = useNav((s) => s.screen);
  const param = useNav((s) => s.param);
  const go = useNav((s) => s.go);
  const settings = screen === "device" && param === "settings";
  const current = settings ? null : screen === "capture" ? "tones" : screen;
  return (
    <nav aria-label="Main" className="flex flex-col gap-1 overflow-y-auto border-r border-seam p-2">
      {ITEMS.map(({ screen: s, label, icon: Icon }) => (
        <RailItem key={s} label={label} active={current === s} onClick={() => go(s)}>
          <Icon className="size-5" aria-hidden />
        </RailItem>
      ))}
      <span className="flex-1" />
      <RailItem label="Settings" active={settings} onClick={() => go("device", "settings")}>
        <Settings2 className="size-5" aria-hidden />
      </RailItem>
    </nav>
  );
}

function RailItem({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center gap-1 rounded-md pt-2 pb-1.5 text-[12px] font-medium text-silkscreen-3 transition-colors hover:bg-faceplate hover:text-silkscreen",
        active && "bg-secondary text-silkscreen hover:bg-secondary",
      )}
    >
      {children}
      {label}
    </button>
  );
}
