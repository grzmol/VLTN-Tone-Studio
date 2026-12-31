import { loadGearFonts } from "./fonts";
import type { GearSpec, RenderedGear } from "./spec";
import { GearStudio } from "./studio";

export type GearRequest = { id: number; spec: GearSpec };
export type GearReply = { id: number; gear: RenderedGear } | { id: number; error: string };

const scope = self as unknown as { fonts: FontFaceSet; onmessage: (e: MessageEvent<GearRequest>) => void; postMessage(reply: GearReply): void };

let ready: Promise<GearStudio> | null = null;
const studio = () => (ready ??= loadGearFonts(scope.fonts).then(() => new GearStudio()));

scope.onmessage = async ({ data: { id, spec } }) => {
  try {
    scope.postMessage({ id, gear: await (await studio()).shoot(spec) });
  } catch (e) {
    scope.postMessage({ id, error: e instanceof Error ? e.message : String(e) });
  }
};
