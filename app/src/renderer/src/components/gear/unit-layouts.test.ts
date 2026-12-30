import { describe, expect, it } from "vitest";
import { DEVICE_KEYS, profileFor } from "@shared/devices";
import { UNIT_LAYOUTS } from "./unit-layouts";

interface Area {
  name: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const area = (name: string, x: number, y: number, w: number, h: number): Area => ({ name, left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 });

describe.each(DEVICE_KEYS)("unit layout of the %s", (device) => {
  const { w, h, screen, knobs, buttons, feet, treadle } = UNIT_LAYOUTS[device];
  const parts = [
    area("screen", screen.x, screen.y, screen.w, screen.h),
    ...knobs.map((k, i) => area(`knob ${i}`, k.x, k.y, 2 * k.r, 2 * k.r)),
    ...buttons.map((b, i) => area(`button ${i}`, b.x, b.y, b.w, b.h)),
    ...feet.map((f, i) => area(`footswitch ${i}`, f.x, f.y, 2 * f.r, 2 * f.r)),
    ...(treadle ? [area("treadle", treadle.x, treadle.y, treadle.w, treadle.h)] : []),
  ];

  it("has as many footswitches as the profile", () => {
    expect(feet).toHaveLength(profileFor(device).footswitches);
  });

  it("keeps every part on the body", () => {
    expect(parts.filter((p) => p.left < 0 || p.right > w || p.top < 0 || p.bottom > h)).toEqual([]);
  });

  it("keeps the parts apart", () => {
    const overlaps = parts.flatMap((a, i) => parts.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map((b) => `${a.name} / ${b.name}`));
    expect(overlaps).toEqual([]);
  });
});

it("knows the switches a GP-5 and a GP-50 really have", () => {
  expect([profileFor("gp5").footswitches, profileFor("gp50").footswitches]).toEqual([1, 2]);
});
