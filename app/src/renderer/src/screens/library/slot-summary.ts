import { useEffect } from "react";
import { notifyError } from "@/app/notify";
import { summarize, type PresetSummary } from "@/components/write/preset-summary";
import { useGp200Catalog } from "@/gp200/app/catalog-store";
import { useDevice } from "@/state/device";
import { useLibrary } from "./store";

/** Load what backups on this computer say about the slots. It never reads the pedal. */
export function useKnownSlots() {
  const device = useDevice((s) => s.device);
  useEffect(() => {
    const { collectionsLoaded, refreshCollections } = useLibrary.getState();
    if (device && !collectionsLoaded) void refreshCollections().catch((e) => notifyError("Couldn't open the library", e));
  }, [device]);
}

/** What is known about the preset called `name` in `slot`, or null while the slot is unread or holds another preset. */
export function useSlotSummary(slot: number | undefined, name: string | undefined): PresetSummary | null {
  useGp200Catalog((s) => s.catalog);
  const saved = useDevice((s) => (s.slot === slot ? s.saved?.prst : undefined));
  const body = useLibrary((s) => (slot === undefined ? undefined : s.bodies[slot]?.prst));
  const prst = saved ?? body;
  const summary = prst ? summarize(prst) : null;
  return summary?.name === name ? summary : null;
}
