import { Search } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { useUi } from "@/state/ui";
import { keyLabel } from "./keys";

/** Title-bar entry to the command palette. */
export function SearchButton() {
  const open = useUi((s) => s.setPaletteOpen);
  return (
    <button
      type="button"
      aria-label="Search everything"
      aria-keyshortcuts="Control+K Meta+K"
      onClick={() => open(true)}
      className="no-drag flex h-8 w-full max-w-[380px] min-w-0 items-center gap-2 whitespace-nowrap rounded-button bg-well px-3 text-[13px] text-silkscreen-3 shadow-[inset_0_0_0_1px_var(--seam-strong)] transition-colors hover:text-silkscreen"
    >
      <Search className="size-4" aria-hidden />
      Search
      <Kbd className="h-5 max-[900px]:hidden rounded-xs bg-white/8 px-1.5 text-[12px] font-semibold text-silkscreen-2 shadow-[inset_0_0_0_1px_var(--edge)]">{keyLabel(["Mod", "K"])}</Kbd>
    </button>
  );
}
