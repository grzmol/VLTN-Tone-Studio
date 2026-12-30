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

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The top of a real pedal; `x` and `y` are centres, measured from the top left corner of the body. */
export interface UnitLayout {
  w: number;
  h: number;
  body: string;
  panel?: Rect & { color: string };
  screen: Rect;
  knobs: { x: number; y: number; r: number }[];
  buttons: (Rect & { lit?: string })[];
  feet: { x: number; y: number; r: number; ring: string }[];
  treadle?: Rect & { grip: "ribs" | "grain" };
  prints: { text: string; x: number; y: number; size: number; color?: string }[];
}

export type GearSpec =
  | { kind: "pedal"; name: string; w: number; h: number; look: PedalLook; knobs: Placed[]; toggles: Placed[]; faders: Placed[]; foot: Placed }
  | { kind: "capture"; w: number; h: number; foot: Placed }
  | { kind: "amp"; name: string; look: AmpFinish; knobs: Pick<Placed, "id" | "label">[] }
  | { kind: "strip"; name: string; caption: string; w: number; h: number; look: AmpFinish; knobs: Placed[]; toggles: Placed[]; foot: Placed }
  | ({ kind: "unit"; name: string; slot: string; blocks: string[] } & UnitLayout)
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
export const RENDERER_VERSION = 4;

export const LED_SPOT = "@led";
export const SCREEN_SPOT = "@screen";
