import * as T from "three";
import { BLOCK_HEX, lum, shade, type AmpFinish, type PlateKind } from "../art";
import { LED_SPOT, SCREEN_SPOT, type GearSpec, type Placed } from "./spec";
import { black, brass, brushedMetal, chrome, clothMaterial, hole, leather, paint, physical, rubber, steel, treadPlate, tweed } from "./materials";
import { batSwitch, box, contactShadow, cylinder, decal, footswitch, jack, knob, lettering, markSpot, mesh, placeKnob, placeLed, put, roundedRect, rubberPad, scale, screw, sideJacks, text, turned, type KnobKind } from "./parts";

type Spec<K extends GearSpec["kind"]> = Extract<GearSpec, { kind: K }>;

const PEDAL_DEPTH = 36;
const KNOB_GROWTH = 1.16;
const STRIP_KNOB = 0.88;

function footAndLed(g: T.Group, foot: Placed, ledY: number) {
  put(g, footswitch(foot.r * 0.72), foot.x, foot.y);
  markSpot(g, foot.id, foot.x, foot.y, 6, foot.r * 1.3);
  placeLed(g, LED_SPOT, foot.x, ledY, 0);
}

function treadle(g: T.Group, w: number, top: number, height: number, color: string) {
  const plate = new T.Group();
  plate.add(box(w - 20, height, 9, 8, 2, physical({ color, metalness: 0.7, roughness: 0.35, clearcoat: 0.4 })));
  put(plate, box(w - 28, height - 8, 3, 6, 1, rubber), 0, 0, 2.6);
  for (let y = height / 2 - 12; y > -height / 2 + 8; y -= 6.1) put(plate, box(w - 36, 2.6, 2.4, 1.2, 0.6, rubber), 0, y, 4.6);
  plate.rotation.x = -0.07;
  put(g, plate, 0, top - height / 2, 17);
  put(g, box(w - 34, height * 0.55, 10, 4, 1, black), 0, top - height / 2, 8);
}

function pedal({ name, w, h, look, knobs, toggles, faders, foot }: Spec<"pedal">): T.Group {
  const g = new T.Group();
  const X = (x: number) => x - w / 2;
  const Y = (y: number) => h / 2 - y;
  const body = look.metal ? brushedMetal(look.body) : paint(look.body);
  g.add(box(w - 6, h - 5, PEDAL_DEPTH, look.rx, Math.min(3.4, look.rx * 0.6), body));
  put(g, box(w - 7, h - 6, 2.4, look.rx, 0.6, rubber), 0, 0, -PEDAL_DEPTH - 0.2);
  sideJacks(g, w, Y(h * 0.5), -PEDAL_DEPTH / 2);

  const lift = look.cover ? -8 : 0;
  const placed = [...knobs, ...toggles, ...faders];
  const reach = (p: Placed) => (faders.includes(p) ? 30 : p.r);
  const top = Math.min(...placed.map((p) => p.y - reach(p))) + lift - 7;
  const bottom = Math.max(...placed.map((p) => p.y + reach(p))) + lift + 15;
  const surface = look.panel && placed.length ? 1.7 : 0;
  if (surface) {
    if (look.panel?.border) put(g, box(w - 11.4, bottom - top + 1.6, 1.9, 4.8, 0.4, paint(look.panel.border)), 0, Y((top + bottom) / 2), 1.2);
    put(g, box(w - 13, bottom - top, 2.2, 4, 0.7, brushedMetal(look.panel?.color ?? look.body)), 0, Y((top + bottom) / 2), 1);
  }

  const coverH = h * 0.27;
  const nameY = look.cover ? h - 6 - coverH - 10 : 20;
  const subY = look.cover ? nameY - 10.5 : 31;
  put(
    g,
    decal(w - 10, h - 10, 9, (c) => {
      c.translate(-5, -5);
      for (const [y, bandH, color] of look.bands ?? []) {
        c.fillStyle = color;
        c.fillRect(6, y > 100 ? y + h - 150 : y + 3, w - 12, bandH);
      }
      text(c, name, w / 2, nameY, 14, w - (look.treadle ? 40 : 22), { color: look.ink, font: look.font });
      if (look.sub && !(look.cover && toggles.length)) text(c, look.sub, w / 2, subY, 4.4, w - 26, { color: look.ink, spacing: 0.6 });
      if (!look.cover) contactShadow(c, foot.x, foot.y, foot.r * 0.9, 0.4);
    }),
    0,
    0,
    0.12,
  );
  if (placed.length)
    put(
      g,
      decal(w - 14, bottom - top, 9, (c) => {
        c.translate(-7, -top + lift);
        for (const k of knobs) {
          const r = k.r * KNOB_GROWTH;
          contactShadow(c, k.x, k.y, r, 0.42);
          scale(c, k.x, k.y, r, look.labelInk, r / 9);
          text(c, k.label.toUpperCase(), k.x, k.y + k.r + 8.6, 5, 30, { color: look.labelInk, spacing: 0.25 });
        }
        for (const t of toggles) text(c, t.label.toUpperCase(), t.x, t.y + 9.5, 4.6, 28, { color: look.labelInk, spacing: 0.2 });
        for (const f of faders) {
          c.fillStyle = look.labelInk;
          c.globalAlpha = 0.35;
          for (let i = -2; i <= 2; i++) c.fillRect(f.x - 3.6, f.y + i * 13 - 0.2, 7.2, 0.4);
          c.globalAlpha = 1;
          text(c, f.label.replace(/Hz$/, ""), f.x, f.y + 38, 4.6, 11, { color: look.labelInk });
        }
      }),
      0,
      Y((top + bottom) / 2),
      surface + 0.2,
    );

  const kind: KnobKind = look.darkKnobs ? "black" : "chrome";
  for (const k of knobs) placeKnob(g, k.id, X(k.x), Y(k.y + lift), surface, k.r * KNOB_GROWTH, kind, look.cap, k.r + 14.6);
  for (const t of toggles) {
    put(g, box(15, 7.4, 1.2, 3.6, 0.4, hole), X(t.x), Y(t.y + lift), surface + 0.7);
    markSpot(g, t.id, X(t.x), Y(t.y + lift), surface + 1, 7, 3.3);
  }
  for (const f of faders) {
    put(g, box(2, 56, 0.7, 1, 0.1, hole), X(f.x), Y(f.y + lift), surface + 0.5);
    markSpot(g, f.id, X(f.x), Y(f.y + lift), surface + 3, 4.6, 26);
  }

  if (look.treadle) treadle(g, w, Y(28), look.treadle + 34, look.treadleColor ?? "#1d1d20");
  if (look.cover) {
    const cover = new T.Group();
    cover.add(box(w - 13, coverH, 9, 6, 2, body));
    put(cover, rubberPad(w - 24, coverH - 11), 0, -1, 1.6);
    for (let i = 0; i < 4; i++) put(cover, box(w - 34, 1.8, 1.4, 0.8, 0.4, rubber), 0, coverH / 2 - 14 - (i * (coverH - 24)) / 3.4, 2.7);
    cover.rotation.x = -0.085;
    put(g, cover, 0, Y(h - coverH / 2 - 6), 8.4);
    markSpot(g, foot.id, 0, Y(h - coverH / 2 - 6), 9, w * 0.36, coverH * 0.42);
    placeLed(g, LED_SPOT, 0, Y(16), 0);
    for (const side of [-1, 1]) put(g, screw(1.8), side * (w / 2 - 10), Y(12));
  } else {
    footAndLed(g, { ...foot, x: X(foot.x), y: Y(foot.y) }, Y(foot.y - foot.r - 11));
    const inset = Math.max(10, look.rx * 0.7);
    for (const side of [-1, 1]) put(g, screw(1.8), side * (w / 2 - inset), Y(h - inset - 2));
  }
  return g;
}

function capture({ w, h, foot }: Spec<"capture">): T.Group {
  const g = new T.Group();
  g.add(box(w - 6, h - 5, PEDAL_DEPTH, 9, 3.4, paint("#1a1b1e")));
  put(g, box(w - 7, h - 6, 2.4, 8, 0.6, rubber), 0, 0, -PEDAL_DEPTH - 0.2);
  sideJacks(g, w, 0, -PEDAL_DEPTH / 2);
  const screenY = h / 2 - 48;
  put(g, box(w - 14, 70, 3, 6, 1, black), 0, screenY, 2);
  put(g, box(w - 22, 62, 0.6, 3, 0.2, physical({ color: "#060a0c", roughness: 0.12, clearcoat: 1 })), 0, screenY, 2.4);
  markSpot(g, SCREEN_SPOT, 0, screenY, 2.8, (w - 22) / 2, 31);
  put(g, decal(w - 20, 10, 10, (c) => text(c, "SNAPTONE", (w - 20) / 2, 5, 6, w - 30, { spacing: 1.2 })), 0, screenY - 43, 0.12);
  footAndLed(g, { ...foot, x: foot.x - w / 2, y: h / 2 - foot.y }, h / 2 - (foot.y - foot.r - 11));
  for (const side of [-1, 1]) put(g, screw(1.8), side * (w / 2 - 10), -h / 2 + 12);
  return g;
}

const PLATE: Record<PlateKind, string> = { silver: "#c9ccd0", gold: "#d0a94f", black: "#1c1d20", cream: "#e9dfc6", blue: "#5b89b4", chrome: "#cfd3d8", white: "#efece2" };
const SCRIPT = "Lobster";
const BLOCK = "Oswald";

const covering = (look: AmpFinish) => (look.tolexKind === "tweed" ? tweed(look.tolex, shade(look.tolex, -0.22), shade(look.tolex, 0.25)) : leather(look.tolex));
const hardware = (look: AmpFinish) => (look.plate === "gold" || look.plate === "cream" ? brass : look.plate === "black" ? black : chrome);

function corners(g: T.Group, w: number, h: number, z: number, material: T.Material) {
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      put(g, box(15, 15, 8, 5, 2, material), x * (w / 2 - 6.6), y * (h / 2 - 6.6), z + 1.1);
      put(g, screw(1, material), x * (w / 2 - 8), y * (h / 2 - 8), z + 1.2);
    }
}

function handle(g: T.Group, w: number, y: number, z: number, material: T.Material) {
  const path = new T.CatmullRomCurve3([[-w / 2, 0], [-w / 2 + 7, 5], [-w / 4, 9.5], [0, 10.5], [w / 4, 9.5], [w / 2 - 7, 5], [w / 2, 0]].map(([x, up]) => new T.Vector3(x, up, 0)));
  const strap = put(g, mesh(new T.TubeGeometry(path, 60, 3.2, 14), rubber), 0, y, z);
  strap.scale.z = 2.6;
  for (const side of [-1, 1]) put(g, box(13, 5, 17, 2, 1, material), (side * w) / 2, y + 1.6, z + 8);
}

function grille(w: number, h: number, look: AmpFinish, hasBack: boolean) {
  const g = new T.Group();
  const isMesh = look.clothKind === "mesh";
  const back = shade(look.cloth, -0.45);
  const cloth = mesh(new T.ShapeGeometry(roundedRect(w, h, 2)), clothMaterial(shade(look.cloth, isMesh ? 0.3 : 0.16), back, isMesh));
  cloth.castShadow = false;
  g.add(cloth);
  if (hasBack) put(g, mesh(new T.PlaneGeometry(w, h), physical({ color: isMesh ? "#050506" : back, roughness: 1 })), 0, 0, -1.4);
  return g;
}

function piping(w: number, h: number, color: string) {
  return box(w + 2.4, h + 2.4, 3, 4, 1, physical({ color, roughness: 0.45, clearcoat: 0.4 }), [w - 1.6, h - 1.6, 3]);
}

function amp({ name, look, knobs }: Spec<"amp">): T.Group {
  const g = new T.Group();
  const W = 300;
  const H = 136;
  const D = 96;
  const metal = hardware(look);
  const shell = covering(look);
  g.add(box(W, H, D - 14, 9, 3, shell));
  put(g, box(W, H, 14.4, 9, 3, shell, [W - 22, H - 20, 3]), 0, 0, 14);
  for (const x of [-1, 1]) for (const z of [-8, -70]) put(g, cylinder(6, 7, 7, rubber), x * (W / 2 - 30), -H / 2 - 3, z).rotation.x = 0;
  corners(g, W, H, 13.6, metal);

  const isOrange = look.template === "orange";
  const isTread = look.template === "mesa" || look.template === "diezel";
  const innerW = W - 22;
  const innerH = H - 20;
  const plateH = 46;
  const isPlateOnTop = look.layout === "top" && !isOrange && !isTread;
  const plateY = isOrange ? -26 : ((innerH - plateH) / 2) * (isPlateOnTop ? 1 : -1);
  const face = 7;
  if (look.piping) put(g, piping(innerW, innerH, look.piping), 0, 0, 15);
  const plateColor = PLATE[look.plate];
  if (isOrange) put(g, box(innerW - 1, innerH - 1, 3, 3, 0.8, physical({ color: plateColor, roughness: 0.5, clearcoat: 0.6 })), 0, 0, face);
  else put(g, box(innerW - 1, plateH, 4, 2, 1, brushedMetal(plateColor)), 0, plateY, face);

  const upperH = innerH - plateH - 3;
  const upperY = isOrange ? 30 : ((innerH - upperH) / 2) * (isPlateOnTop ? -1 : 1);
  if (isTread) {
    put(g, box(innerW - 1, upperH, 3, 2, 0.8, treadPlate()), 0, upperY, face);
    for (const side of [-1, 1]) {
      put(g, box(70, 34, 1.4, 2, 0.4, hole), side * 74, upperY, face + 0.8);
      for (let i = 0; i < 15; i++) put(g, box(2, 33, 4, 1, 0.8, steel), side * 74 - 32 + i * 4.6, upperY, face + 3);
    }
    put(g, box(70, 25, 4, 3, 1, black), 0, upperY, face + 3.6);
    put(g, lettering(name.toUpperCase(), 12, 58, BLOCK, { color: "#e4e7eb", metalness: 1, roughness: 0.2 }, 1), 0, upperY, face + 3.8);
  } else if (isOrange) {
    put(g, lettering(name, 30, innerW - 70, SCRIPT, { color: "#151515", roughness: 0.4, clearcoat: 0.6 }), 0, upperY, face);
    put(g, box(innerW - 18, 1.4, 1, 0.5, 0.2, physical({ color: look.tolex, roughness: 0.4 })), 0, 7, face + 0.6);
    for (const side of [-1, 1]) {
      const bar = new T.CatmullRomCurve3([[-22, 0], [-20, 8], [20, 8], [22, 0]].map(([y, z]) => new T.Vector3(0, y, z)));
      put(g, mesh(new T.TubeGeometry(bar, 30, 1.9, 12), chrome), side * (innerW / 2 - 9), 4, face);
    }
  } else {
    put(g, grille(innerW - 2, upperH, look, true), 0, upperY, face - 3);
    const logoW = Math.min(innerW - 60, 34 + name.length * 13);
    const logoX = look.badge === "center" ? 0 : (look.badge === "left" ? -1 : 1) * ((innerW - logoW) / 2 - 12);
    const isChromeLogo = look.piping === null || lum(look.cloth) > 0.4;
    put(g, lettering(name, 30, logoW, look.template === "classic" || look.template === "marshall" ? SCRIPT : BLOCK, isChromeLogo ? { color: "#e4e7eb", metalness: 1, roughness: 0.2 } : { color: "#f3ecd8", roughness: 0.35, clearcoat: 0.8 }), logoX, upperY, face - 2);
  }

  const printZ = face + 0.15;
  const rowY = plateY + 4;
  const left = -72;
  const right = 96;
  const xs = knobs.map((_, i) => (knobs.length === 1 ? 12 : left + ((right - left) * i) / (knobs.length - 1)));
  const r = knobs.length > 6 ? 7 : 8;
  const printW = innerW - 2;
  put(
    g,
    decal(printW, plateH, 10, (c) => {
      const cy = plateH / 2 - 4;
      knobs.forEach((k, i) => {
        const x = xs[i] + printW / 2;
        contactShadow(c, x, cy, r);
        scale(c, x, cy, r, look.ink, 0.9);
        text(c, k.label.toUpperCase(), x, 40.6, 5.2, 26, { color: look.ink, spacing: 0.2 });
      });
      text(c, "POWER", printW / 2 - 122, 40.6, 4.6, 20, { color: look.ink });
      text(c, "INPUT", printW / 2 + 123, 40.6, 4.6, 20, { color: look.ink });
      contactShadow(c, printW / 2 + 123, cy, 6);
      contactShadow(c, printW / 2 - 122, cy, 4.5);
    }),
    0,
    plateY,
    printZ,
  );
  const kind: KnobKind = look.darkKnobs ? "black" : look.plate === "cream" ? "cream" : "chrome";
  knobs.forEach((k, i) => placeKnob(g, k.id, xs[i], rowY, printZ, r, kind, look.darkKnobs ? look.knobInsert : null));
  put(g, batSwitch(), -122, rowY, printZ);
  placeLed(g, LED_SPOT, -102, rowY, printZ, 3.6);
  put(g, jack(5), 123, rowY, printZ);
  if (look.handle !== "none") handle(g, 96, H / 2, -36, metal === black ? chrome : metal);
  return g;
}

function strip({ name, caption, w, h, look, knobs, toggles, foot }: Spec<"strip">): T.Group {
  const g = new T.Group();
  const X = (x: number) => x - w / 2;
  const Y = (y: number) => h / 2 - y;
  const face = 4;
  const printZ = face + 0.3;
  g.add(box(w, h, 24, 14, 5, covering(look)));
  put(g, box(w - 18, h - 16, 5, 7, 1.8, brushedMetal(PLATE[look.plate])), 0, 0, face - 1.5);
  const jackX = 62;
  const nameX = w - 240;
  const ledX = w - 122;
  put(
    g,
    decal(w - 24, h - 22, 3, (c) => {
      c.translate(-12, -11);
      for (const k of knobs) {
        const r = k.r * STRIP_KNOB;
        contactShadow(c, k.x, k.y, r);
        scale(c, k.x, k.y, r, look.ink, 1.8);
        text(c, k.label.toUpperCase(), k.x, 101, 11.5, 100, { color: look.ink, spacing: 0.8 });
      }
      for (const t of toggles) text(c, t.label.toUpperCase(), t.x, 101, 11, 60, { color: look.ink, spacing: 0.6 });
      text(c, "INPUT", jackX, 101, 10.5, 60, { color: look.ink, spacing: 0.8 });
      text(c, "POWER", foot.x, 101, 10.5, 60, { color: look.ink, spacing: 0.8 });
      text(c, caption, nameX, 92, 10, 200, { color: look.ink, spacing: 1.6 });
      contactShadow(c, jackX, 58, 18);
      c.globalAlpha = 0.3;
      c.fillStyle = look.ink;
      c.fillRect(w - 366, 30, 1, 64);
    }),
    0,
    0,
    printZ,
  );
  const kind: KnobKind = look.darkKnobs ? "black" : look.plate === "cream" ? "cream" : "chrome";
  for (const k of knobs) placeKnob(g, k.id, X(k.x), Y(k.y), printZ, k.r * STRIP_KNOB, kind, look.darkKnobs ? look.knobInsert : null, -(k.r * STRIP_KNOB + 21));
  for (const t of toggles) {
    put(g, box(34, 17, 2, 8, 0.6, hole), X(t.x), Y(t.y), printZ + 1);
    markSpot(g, t.id, X(t.x), Y(t.y), printZ + 1.4, 16, 7.6);
  }
  const isInkLight = lum(look.ink) > 0.5;
  put(g, lettering(name, 34, 208, look.template === "classic" || look.template === "marshall" || look.template === "orange" ? SCRIPT : BLOCK, isInkLight ? { color: "#e4e7eb", metalness: 1, roughness: 0.2 } : { color: "#17171a", roughness: 0.4, clearcoat: 0.6 }, 2.6), X(nameX), Y(56), printZ);
  put(g, jack(13), X(jackX), Y(58), printZ);
  placeLed(g, LED_SPOT, X(ledX), Y(58), printZ, 6);
  put(g, batSwitch(), X(foot.x), Y(58), printZ).scale.setScalar(2.4);
  markSpot(g, foot.id, X(foot.x), Y(58), printZ, 26);
  return g;
}

const glow = (color: string, power: number) => physical({ color: "#000", emissive: new T.Color(color), emissiveIntensity: power, roughness: 0.4, envMapIntensity: 0.4 });

function unitScreen({ name, slot, blocks, screen: { w, h } }: Spec<"unit">) {
  const print = decal(
    w,
    h,
    12,
    (c) => {
      c.fillStyle = "#0a1230";
      c.fillRect(0, 0, w, h);
      text(c, slot, w * 0.27, h * 0.23, h * 0.36, w * 0.44);
      c.fillStyle = "#2f9fd0";
      c.fillRect(0, h * 0.42, w, h * 0.3);
      text(c, name, w / 2, h * 0.58, h * 0.24, w * 0.9);
      const step = (w - 6) / blocks.length;
      blocks.forEach((code, i) => {
        c.fillStyle = BLOCK_HEX[code as keyof typeof BLOCK_HEX] ?? "#8e8e93";
        c.fillRect(3 + i * step, h * 0.82, step - 1.2, h * 0.09);
      });
    },
    { color: "#000", clearcoat: 0.4, roughness: 0.3, envMapIntensity: 0.3 },
  );
  const lit = print.material as T.MeshPhysicalMaterial;
  lit.emissive = new T.Color("#fff");
  lit.emissiveMap = lit.map;
  lit.emissiveIntensity = 0.95;
  return print;
}

function expressionPedal(w: number, h: number, grip: "ribs" | "grain") {
  const g = new T.Group();
  g.add(box(w, h, 12, 9, 2, physical({ color: "#141416", roughness: 0.6 })));
  put(g, box(w - 8, h - 8, 3, 6, 1, grip === "grain" ? leather("#101012") : rubber), 0, 0, 2);
  if (grip === "ribs") for (let y = h / 2 - 16; y > -h / 2 + 12; y -= 9) put(g, box(w - 26, 3, 2, 1.4, 0.6, rubber), 0, y, 3.6);
  g.rotation.x = -0.05;
  return g;
}

function unit(spec: Spec<"unit">): T.Group {
  const { w, h, body, panel, screen, knobs, buttons, feet, treadle: pedalArea, prints } = spec;
  const g = new T.Group();
  const X = (x: number) => x - w / 2;
  const Y = (y: number) => h / 2 - y;
  g.add(box(w, h, 40, 7, 3, physical({ color: body, metalness: 0.35, roughness: 0.55, clearcoat: 0.2 })));
  put(g, box(w - 1, h - 1, 2.4, 6, 0.6, rubber), 0, 0, -40.2);
  if (panel) put(g, box(panel.w, panel.h, 1.6, 5, 0.5, physical({ color: panel.color, roughness: 0.6, envMapIntensity: 0.45 })), X(panel.x), Y(panel.y), 0.6);
  const surface = panel ? 0.6 : 0;

  put(g, box(screen.w + 6, screen.h + 6, 2, 3, 0.6, black), X(screen.x), Y(screen.y), surface + 0.8);
  put(g, unitScreen(spec), X(screen.x), Y(screen.y), surface + 1);
  put(
    g,
    decal(w - 4, h - 4, 8, (c) => {
      c.translate(-2, -2);
      for (const k of knobs) contactShadow(c, k.x, k.y, k.r);
      for (const f of feet) contactShadow(c, f.x, f.y, f.r);
      for (const p of prints) text(c, p.text, p.x, p.y, p.size, w, { color: p.color ?? "#d9dade", spacing: p.size * 0.06 });
    }),
    0,
    0,
    surface + 0.15,
  );
  for (const k of knobs) {
    const dial = put(g, knob(k.r, "black", "#17181b"), X(k.x), Y(k.y), surface);
    put(dial, box(k.r * 0.12, k.r * 0.5, 0.4, 0.1, 0, physical({ color: "#f2f2f2" })), 0, k.r * 0.55, (dial.userData.top as number) + 0.2);
  }
  for (const b of buttons) put(g, box(b.w, b.h, 4, Math.min(b.w, b.h) / 2, 0.8, b.lit ? glow(b.lit, 0.9) : black), X(b.x), Y(b.y), surface + 3);
  for (const f of feet) {
    put(g, turned([[f.r * 0.62, 1.6], [f.r * 0.94, 1.6], [f.r, 0.8], [f.r, 0]], glow(f.ring, 0.9)), X(f.x), Y(f.y));
    put(g, footswitch(f.r * 0.52), X(f.x), Y(f.y), 1.2);
  }
  if (pedalArea) put(g, expressionPedal(pedalArea.w, pedalArea.h, pedalArea.grip), X(pedalArea.x), Y(pedalArea.y), 13);
  return g;
}

function speaker() {
  const s = new T.Group();
  s.add(turned([[43, 0], [43, 2.4], [39, 2.6], [38, 1.2]].reverse() as [number, number][], physical({ color: "#8d9198", metalness: 1, roughness: 0.35, side: T.DoubleSide })));
  s.add(turned([[33.5, 1.4], [36, 3], [38, 1.4]], rubber));
  s.add(turned([[12, -10], [24, -3.5], [33.5, 1.6]], physical({ color: "#8a8178", roughness: 0.75, side: T.DoubleSide })));
  s.add(turned([[0, -3], [5, -3.6], [10, -5.5], [12.5, -9]], physical({ color: "#4a4643", roughness: 0.4, side: T.DoubleSide })));
  for (let i = 0; i < 8; i++) put(s, screw(1.3), Math.cos(i * 0.785 + 0.39) * 40.8, Math.sin(i * 0.785 + 0.39) * 40.8, 2.4);
  return s;
}

function cab({ name, look, speakers, ir }: Spec<"cab">): T.Group {
  const g = new T.Group();
  const W = 236;
  const H = speakers === 4 ? 200 : 150;
  const D = 100;
  const shell = covering(look);
  g.add(box(W, H, D - 20, 8, 3, shell));
  put(g, box(W, H, 20.4, 8, 3, shell, [W - 20, H - 20, 3]), 0, 0, 20);
  corners(g, W, H, 19.6, hardware(look));
  const innerW = W - 20;
  const innerH = H - 20;
  put(g, mesh(new T.PlaneGeometry(innerW, innerH), physical({ color: "#262422", roughness: 0.9 })), 0, 0, 0.3);
  for (const x of speakers === 1 ? [0] : [-1, 1]) for (const y of speakers === 4 ? [-1, 1] : [0]) put(g, speaker(), x * innerW * 0.247, y * innerH * 0.25, 11);
  put(g, grille(innerW, innerH, look, false), 0, 0, 14.6);
  if (look.piping) put(g, piping(innerW, innerH, look.piping), 0, 0, 21);
  put(g, box(66, 13, 3, 2.5, 0.8, brushedMetal("#c9cdd3")), 0, -innerH / 2 + 13, 17.4);
  put(g, decal(64, 12, 14, (c) => text(c, ir ? "USER IR" : name, 32, 6.4, 8.6, 56, { color: "#111" })), 0, -innerH / 2 + 13, 17.6);
  for (const x of [-1, 1])
    for (const z of [4, -66]) {
      put(g, cylinder(6, 6, 6, rubber), x * (W / 2 - 20), -H / 2 - 6, z).rotation.set(0, 0, Math.PI / 2);
      put(g, box(9, 5, 12, 1, 0.5, steel), x * (W / 2 - 20), -H / 2 - 0.8, z + 6);
    }
  handle(g, 70, H / 2, -30, chrome);
  return g;
}

export function buildGear(spec: GearSpec): T.Group {
  switch (spec.kind) {
    case "pedal":
      return pedal(spec);
    case "capture":
      return capture(spec);
    case "amp":
      return amp(spec);
    case "strip":
      return strip(spec);
    case "unit":
      return unit(spec);
    case "cab":
      return cab(spec);
  }
}
