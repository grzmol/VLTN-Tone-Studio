import type { Control } from "../controls";
import type { GearKnob } from "../types";
import type { Placed } from "./spec";

const KNOB_HIT_MARGIN = 5;
const FOOT_HIT_MARGIN = 3;
const round = (n: number) => Math.round(n * 10) / 10;

/** The drawing's controls as positions for the 3D model, so both share one layout. */
export function spotsOf(controls: Control[], knobs: readonly GearKnob[]) {
  const labels = new Map(knobs.map((k) => [k.id, k.label]));
  const place = (c: Control, margin: number): Placed => ({ id: c.id, label: labels.get(c.id) ?? "", x: round(c.x + c.w / 2), y: round(c.y + c.h / 2), r: round(c.w / 2 - margin) });
  const foot = controls.find((c) => c.kind === "fs");
  if (!foot) throw new Error("A pedal drawing needs a footswitch control");
  return {
    sliders: controls.filter((c) => c.kind === "slider" && !c.fader).map((c) => place(c, KNOB_HIT_MARGIN)),
    faders: controls.filter((c) => c.kind === "slider" && c.fader).map((c) => place(c, 0)),
    switches: controls.filter((c) => c.kind === "switch").map((c) => place(c, KNOB_HIT_MARGIN)),
    foot: place(foot, FOOT_HIT_MARGIN),
  };
}
