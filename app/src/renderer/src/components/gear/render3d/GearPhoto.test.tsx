import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { Control } from "../controls";
import { GearPhoto, placeControls } from "./GearPhoto";
import type { GearPicture } from "./pictures";
import { LED_SPOT, type GearSpec } from "./spec";

afterEach(cleanup);

const spec: GearSpec = { kind: "capture", w: 100, h: 150, foot: { id: "fs", label: "", x: 50, y: 132, r: 9 } };
const picture: GearPicture = { full: "blob:full", thumb: "blob:thumb", w: 200, h: 400, spots: { gain: { x: 0.5, y: 0.25, rx: 0.1, ry: 0.05 }, [LED_SPOT]: { x: 0.5, y: 0.8, rx: 0.02, ry: 0.01 } } };
const knob = (value: number): Control => ({ kind: "slider", id: "gain", label: "Gain", value, spec: { min: 0, max: 100 }, x: 0, y: 0, w: 1, h: 1 });

const show = (value: number, isOn: boolean) =>
  render(
    <svg>
      <GearPhoto id="t" spec={spec} picture={picture} view={[100, 200]} controls={[knob(value)]} isOn={isOn} isLarge active={null} />
    </svg>,
  ).container;

it("moves a control to its knob in the picture and drops one the picture does not have", () => {
  const [moved, ...rest] = placeControls([knob(0), { ...knob(0), id: "missing" }], [100, 200], picture.spots);
  expect(rest).toEqual([]);
  expect(moved.x + moved.w / 2).toBeCloseTo(50);
  expect(moved.y + moved.h / 2).toBeCloseTo(50);
  expect(moved.w).toBeGreaterThan(20);
});

it("turns the pointer from -135 to 135 degrees over the knob's range", () => {
  expect(show(0, true).innerHTML).toContain("rotate(-135)");
  cleanup();
  expect(show(100, true).innerHTML).toContain("rotate(135)");
});

it("lights the LED only when the block is on", () => {
  expect(show(0, true).querySelector("ellipse")).not.toBeNull();
  cleanup();
  expect(show(0, false).querySelector("ellipse")).toBeNull();
});
