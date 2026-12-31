import type { DeviceKey } from "@shared/devices";
import type { UnitLayout } from "./render3d/spec";

const BLUE = "#3f5bff";
const WHITE = "#dfe9ff";
const RED = "#ff4a4a";
const GREEN = "#35e07a";
const CYAN = "#25e0d0";
const LIME = "#d6f03c";
const GREY_BODY = "#45484e";
const BLACK_BODY = "#1d1e21";
const GLOSS_PANEL = "#0c0c0e";

/** Evenly spaced positions from `from` to `to`. */
const spread = (count: number, from: number, to: number) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
const knobRow = (xs: number[], y: number, r: number) => xs.map((x) => ({ x, y, r }));
const buttonRow = (xs: number[], y: number, w: number, h = w, lit?: string) => xs.map((x) => ({ x, y, w, h, lit }));

/** Where the controls of each pedal sit, estimated from product photos; the origin is the top left corner of the body. */
export const UNIT_LAYOUTS: Record<DeviceKey, UnitLayout> = {
  gp5: {
    w: 100,
    h: 204,
    body: GREY_BODY,
    screen: { x: 50, y: 82, w: 62, h: 34 },
    knobs: knobRow([27, 73], 27, 18),
    buttons: [],
    feet: [{ x: 50, y: 160, r: 25, ring: BLUE }],
    prints: [
      { text: "VOL", x: 27, y: 52, size: 7 },
      { text: "PARA", x: 73, y: 52, size: 7 },
      { text: "GP-5", x: 50, y: 111, size: 15 },
      { text: "VALETON", x: 50, y: 125, size: 9 },
    ],
  },
  gp50: {
    w: 164,
    h: 208,
    body: GREY_BODY,
    panel: { x: 82, y: 63, w: 152, h: 112, color: GLOSS_PANEL },
    screen: { x: 54, y: 46, w: 74, h: 54 },
    knobs: [...knobRow([24, 56, 88], 96, 10), { x: 132, y: 42, r: 16 }],
    buttons: [...buttonRow([117, 143], 88, 7), ...buttonRow([117, 143], 106, 7)],
    feet: [
      { x: 38, y: 172, r: 21, ring: BLUE },
      { x: 126, y: 172, r: 21, ring: BLUE },
    ],
    prints: [
      { text: "MULTI-EFFECTS PROCESSOR", x: 54, y: 13, size: 5 },
      { text: "VALETON", x: 132, y: 71, size: 8 },
      { text: "A", x: 38, y: 137, size: 13 },
      { text: "GP-50", x: 82, y: 137, size: 17 },
      { text: "B", x: 126, y: 137, size: 13 },
      { text: "TUNER", x: 82, y: 168, size: 5.5 },
      { text: "HOLD FOR LOOPER", x: 82, y: 176, size: 4.5 },
    ],
  },
  gp150: {
    w: 296,
    h: 194,
    body: GREY_BODY,
    panel: { x: 101, y: 59, w: 188, h: 104, color: GLOSS_PANEL },
    screen: { x: 85, y: 43, w: 78, h: 54 },
    knobs: [{ x: 23, y: 33, r: 10 }, ...knobRow([32, 66, 100], 90, 9), { x: 152, y: 42, r: 15 }],
    buttons: [...buttonRow([136, 154, 172], 80, 6), ...buttonRow([136, 154, 172], 95, 6)],
    feet: [
      { x: 32, y: 156, r: 19, ring: BLUE },
      { x: 132, y: 156, r: 19, ring: BLUE },
    ],
    treadle: { x: 246, y: 97, w: 88, h: 180, grip: "grain" },
    prints: [
      { text: "VALETON", x: 28, y: 14, size: 6 },
      { text: "MASTER", x: 23, y: 51, size: 5 },
      { text: "EXP", x: 182, y: 36, size: 6, color: CYAN },
      { text: "PARA", x: 152, y: 65, size: 5 },
      { text: "A", x: 32, y: 124, size: 12 },
      { text: "GP-150", x: 82, y: 124, size: 16 },
      { text: "B", x: 132, y: 124, size: 12 },
      { text: "TUNER", x: 82, y: 152, size: 5.5 },
      { text: "HOLD FOR LOOPER", x: 82, y: 160, size: 4.5 },
    ],
  },
  gp180: {
    w: 290,
    h: 204,
    body: GREY_BODY,
    panel: { x: 145, y: 61, w: 278, h: 110, color: GLOSS_PANEL },
    screen: { x: 86, y: 44, w: 80, h: 56 },
    knobs: [{ x: 23, y: 34, r: 10 }, ...knobRow([32, 66, 100], 94, 9), { x: 156, y: 42, r: 16 }],
    buttons: [
      ...buttonRow([138, 156, 174], 82, 6),
      ...buttonRow([138, 156, 174], 98, 6),
      ...buttonRow(spread(5, 202, 270), 32, 6, 14, CYAN),
      ...buttonRow(spread(5, 202, 270), 62, 6, 14, CYAN),
    ],
    feet: [
      { x: 32, y: 164, r: 20, ring: RED },
      { x: 140, y: 164, r: 20, ring: GREEN },
      { x: 248, y: 164, r: 20, ring: RED },
    ],
    prints: [
      { text: "VALETON", x: 28, y: 14, size: 6 },
      { text: "MASTER", x: 23, y: 52, size: 5 },
      { text: "PARA", x: 156, y: 66, size: 5 },
      { text: "GP-180", x: 236, y: 91, size: 16 },
      { text: "HD MODELING TECH II", x: 236, y: 104, size: 5 },
      { text: "A", x: 32, y: 131, size: 12 },
      { text: "B", x: 140, y: 131, size: 12 },
      { text: "C", x: 248, y: 131, size: 12 },
      { text: "TUNER", x: 86, y: 160, size: 5.5 },
      { text: "HOLD FOR LOOPER", x: 86, y: 168, size: 4.5 },
      { text: "CTRL / TAP", x: 194, y: 164, size: 5.5 },
    ],
  },
  gp200: {
    w: 400,
    h: 222,
    body: BLACK_BODY,
    panel: { x: 137, y: 58, w: 260, h: 86, color: "#17181a" },
    screen: { x: 64, y: 43, w: 100, h: 48 },
    knobs: [...knobRow([24, 64, 104], 84, 8), { x: 134, y: 48, r: 11 }, ...knobRow([163, 185, 207], 40, 6.5), ...knobRow([163, 185, 207], 62, 6.5), { x: 238, y: 48, r: 11 }],
    buttons: [...buttonRow([163, 185, 207, 229], 24, 5), ...buttonRow(spread(10, 132, 256), 86, 9, 6)],
    feet: [...[RED, RED, LIME, BLUE].map((ring, i) => ({ x: 30 + i * 70, y: 134, r: 15, ring })), ...spread(4, 30, 240).map((x) => ({ x, y: 190, r: 15, ring: CYAN }))],
    treadle: { x: 334, y: 111, w: 112, h: 204, grip: "ribs" },
    prints: [
      { text: "VALETON  GP-200", x: 45, y: 9, size: 8 },
      { text: "CTRL", x: 170, y: 156, size: 6.5 },
      { text: "TAP", x: 240, y: 156, size: 6.5 },
      ...["A", "B", "C", "D"].map((text, i) => ({ text, x: 30 + i * 70, y: 212, size: 7 })),
    ],
  },
  gp200lt: {
    w: 320,
    h: 190,
    body: BLACK_BODY,
    panel: { x: 160, y: 60, w: 304, h: 104, color: "#5a5d62" },
    screen: { x: 75, y: 41, w: 110, h: 50 },
    knobs: [...knobRow([26, 66, 106], 92, 11), { x: 150, y: 28, r: 12 }, { x: 150, y: 66, r: 12 }, { x: 182, y: 47, r: 12 }],
    buttons: [...buttonRow(spread(6, 208, 298), 24, 10, 8), ...buttonRow(spread(6, 208, 298), 42, 10, 8), ...buttonRow(spread(4, 214, 292), 64, 7)],
    feet: [WHITE, WHITE, LIME, BLUE].map((ring, i) => ({ x: 34 + i * 84, y: 148, r: 18, ring })),
    prints: [
      { text: "VALETON", x: 162, y: 98, size: 9 },
      { text: "GP-200LT", x: 253, y: 87, size: 14 },
      { text: "MULTI-EFFECTS PROCESSOR", x: 253, y: 100, size: 5.5 },
      { text: "CTRL", x: 202, y: 175, size: 7 },
      { text: "TAP", x: 286, y: 175, size: 7 },
    ],
  },
  gp200jr: {
    w: 330,
    h: 190,
    body: BLACK_BODY,
    panel: { x: 112, y: 64, w: 210, h: 92, color: "#17181a" },
    screen: { x: 64, y: 49, w: 92, h: 50 },
    knobs: [...knobRow([24, 62, 100], 92, 9.5), ...knobRow([140, 186], 48, 11)],
    buttons: [...buttonRow(spread(4, 136, 196), 24, 6), ...buttonRow(spread(5, 128, 202), 76, 10, 6), ...buttonRow(spread(5, 128, 202), 92, 10, 6)],
    feet: [WHITE, WHITE, LIME].map((ring, i) => ({ x: 32 + i * 76, y: 146, r: 17, ring })),
    treadle: { x: 274, y: 95, w: 98, h: 176, grip: "ribs" },
    prints: [
      { text: "VALETON  GP-200JR", x: 52, y: 10, size: 7 },
      { text: "CTRL/TAP", x: 184, y: 172, size: 7 },
    ],
  },
};
