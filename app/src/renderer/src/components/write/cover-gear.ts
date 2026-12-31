import { RIG_BACKGROUNDS, type RigBackground } from "@shared/host/app";
import { artFor } from "@/components/gear";
import { snapToneReplacesAmpCab } from "@/state/device-model";
import type { PresetSummary, SummaryBlock } from "./preset-summary";

export interface CoverGear {
  scene: RigBackground;
  /** The SnapTone that plays in place of the amp */
  capture?: SummaryBlock;
  amp?: SummaryBlock;
  cab?: SummaryBlock;
  /** Up to two pedals that are on: one that shapes the drive, one that adds space or movement */
  pedals: (SummaryBlock | undefined)[];
}

const FRONT = ["DST", "PRE", "WAH", "NR"];
const BACK = ["DLY", "RVB", "MOD", "EQ"];

/** The gear that tells a preset apart at a glance. */
export function coverGear({ device, blocks }: Pick<PresetSummary, "device" | "blocks">): CoverGear {
  const on = blocks.filter((b) => b.enabled && b.model);
  const capture = blocks.find((b) => b.enabled && artFor(b) === "capture" && (b.code === "NS" || b.code === "AMP"));
  const isCabReplaced = capture?.code === "NS" && snapToneReplacesAmpCab(device);
  const amp = blocks.find((b) => b.code === "AMP" && b.model && artFor(b) === "amp");
  const cab = blocks.find((b) => b.code === "CAB" && b.model);
  const firstOn = (codes: string[]) => codes.map((code) => on.find((b) => b.code === code && artFor(b) !== "capture")).find(Boolean);
  return {
    scene: RIG_BACKGROUNDS[((capture ?? amp)?.fxid ?? 0) % RIG_BACKGROUNDS.length],
    capture,
    amp: capture ? undefined : amp,
    cab: isCabReplaced ? undefined : cab,
    pedals: [firstOn(FRONT), firstOn(BACK)],
  };
}
