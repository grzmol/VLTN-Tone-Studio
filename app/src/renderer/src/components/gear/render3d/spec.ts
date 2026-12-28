import type { AmpFinish } from "../art";
import type { PedalStyle } from "../pedal-styles";

export interface Placed {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
}

export type PedalLook = Pick<PedalStyle, "rx" | "cover" | "treadle" | "treadleColor" | "font" | "sub" | "cap" | "panel" | "bands"> & {
  body: string;
  ink: string;
  labelInk: string;
  metal: boolean;
  darkKnobs: boolean;
};

export type GearSpec =
  | { kind: "pedal"; name: string; w: number; h: number; look: PedalLook; knobs: Placed[]; toggles: Placed[]; faders: Placed[]; foot: Placed }
  | { kind: "capture"; w: number; h: number; foot: Placed }
  | { kind: "amp"; name: string; look: AmpFinish; knobs: Pick<Placed, "id" | "label">[] }
  | { kind: "strip"; name: string; caption: string; w: number; h: number; look: AmpFinish; knobs: Placed[]; toggles: Placed[]; foot: Placed }
  | { kind: "unit"; name: string; blocks: string[]; footswitches: number; columns: number; w: number; h: number }
  | { kind: "cab"; name: string; look: AmpFinish; speakers: 1 | 2 | 4; ir: boolean };

/** Where a control landed in the picture, in fractions of its width (`x`, `rx`) and height (`y`, `ry`, `valueY`). */
export interface Spot {
  x: number;
  y: number;
  rx: number;
  ry: number;
  valueY?: number;
}

export interface RenderedGear {
  full: Blob;
  thumb: Blob;
  w: number;
  h: number;
  spots: Record<string, Spot>;
}

/** Bump when the renderer draws the same spec differently: it empties the saved pictures. */
export const RENDERER_VERSION = 3;

export const LED_SPOT = "@led";
export const SCREEN_SPOT = "@screen";
