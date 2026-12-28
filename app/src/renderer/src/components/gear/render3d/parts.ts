import * as T from "three";
import { black, canvas, chrome, hole, physical, random, rubber, steel, texture, type Draw } from "./materials";

type Ctx = OffscreenCanvasRenderingContext2D;

export const SANS = "'Archivo Narrow'";

export function mesh(geometry: T.BufferGeometry, material: T.Material): T.Mesh {
  const m = new T.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function put<O extends T.Object3D>(parent: T.Object3D, child: O, x: number, y: number, z = 0): O {
  child.position.set(x, y, z);
  parent.add(child);
  return child;
}

export function roundedRect(w: number, h: number, radius: number): T.Shape {
  const s = new T.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const r = Math.min(radius, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI);
  return s;
}

/** A bevelled box whose front face is at z = `bevel` and whose body goes back by `depth`; `opening` cuts a window through it. */
export function box(w: number, h: number, depth: number, radius: number, bevel: number, material: T.Material, opening?: [number, number, number]) {
  const shape = roundedRect(w - 2 * bevel, h - 2 * bevel, Math.max(0.1, radius - bevel));
  if (opening) shape.holes.push(roundedRect(opening[0] + 2 * bevel, opening[1] + 2 * bevel, opening[2]));
  const g = new T.ExtrudeGeometry(shape, { depth: Math.max(0.01, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 });
  g.translate(0, 0, -depth + bevel);
  return mesh(g, material);
}

export function cylinder(top: number, bottom: number, height: number, material: T.Material, sides = 40) {
  const m = mesh(new T.CylinderGeometry(top, bottom, height, sides), material);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Turned part from its profile, listed from the axis outwards as [radius, height]. */
export function turned(profile: [number, number][], material: T.Material) {
  const m = mesh(new T.LatheGeometry([...profile].reverse().map(([r, z]) => new T.Vector2(r, z)), 48), material);
  m.rotation.x = Math.PI / 2;
  return m;
}

export function decal(w: number, h: number, pxPerUnit: number, draw: (g: Ctx) => void, material: T.MeshPhysicalMaterialParameters = {}) {
  const print = canvas(w * pxPerUnit, h * pxPerUnit, (g) => {
    g.scale(pxPerUnit, pxPerUnit);
    g.textAlign = "center";
    g.textBaseline = "middle";
    draw(g);
  });
  const m = mesh(new T.PlaneGeometry(w, h), physical({ map: texture(print, { color: true }), transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, ...material }));
  m.castShadow = false;
  return m;
}

export interface TextStyle {
  color?: string;
  font?: string;
  weight?: number;
  spacing?: number;
  isItalic?: boolean;
}

export function text(g: Ctx, value: string, x: number, y: number, size: number, maxW: number, { color = "#fff", font = SANS, weight = 700, spacing = 0, isItalic = false }: TextStyle = {}) {
  g.font = `${isItalic ? "italic " : ""}${weight} ${size}px ${font}`;
  g.letterSpacing = `${spacing}px`;
  const squeeze = Math.min(1, maxW / Math.max(1, g.measureText(value).width));
  g.save();
  g.translate(x, y);
  g.scale(squeeze, squeeze);
  g.fillStyle = color;
  g.fillText(value, 0, 0);
  g.restore();
}

const LETTER_LAYERS = 9;

/** Raised lettering: the same cut-out print stacked in thin layers, so any of the app's fonts gets real thickness. */
export function lettering(value: string, size: number, maxW: number, font: string, face: T.MeshPhysicalMaterialParameters, depth = 2.4) {
  const print = (color: string): Draw => (g, w, h) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.scale(PX, PX);
    text(g, value, w / PX / 2, h / PX / 2, size, maxW, { color, font, weight: 400 });
  };
  const PX = 10;
  const w = maxW + 6;
  const h = size * 1.7;
  const map = texture(canvas(w * PX, h * PX, print("#fff")), { color: true });
  const plane = new T.PlaneGeometry(w, h);
  const side = physical({ ...face, color: new T.Color(face.color).multiplyScalar(0.45), map, alphaTest: 0.5 });
  const front = physical({ ...face, map, alphaTest: 0.5 });
  const group = new T.Group();
  for (let i = 0; i < LETTER_LAYERS; i++) {
    const layer = put(group, mesh(plane, i === LETTER_LAYERS - 1 ? front : side), 0, 0, (depth * (i + 1)) / LETTER_LAYERS);
    layer.receiveShadow = i === LETTER_LAYERS - 1;
  }
  return group;
}

export function markSpot(parent: T.Object3D, id: string, x: number, y: number, z: number, rx: number, ry = rx, valueDrop?: number) {
  const marker = put(parent, new T.Object3D(), x, y, z);
  marker.userData.spot = { id, rx, ry, valueDrop };
}

export type KnobKind = "black" | "chrome" | "cream";

export function knob(r: number, kind: KnobKind, insert?: string | null) {
  const g = new T.Group();
  const isChrome = kind === "chrome";
  const body = isChrome ? chrome : kind === "cream" ? physical({ color: "#e9e0c4", roughness: 0.4, clearcoat: 0.6 }) : black;
  const height = r * 0.95;
  put(g, cylinder(r * 1.12, r * 1.16, r * 0.12, isChrome ? steel : black), 0, 0, r * 0.06);
  const outline = new T.Shape();
  const flutes = isChrome ? 64 : 28;
  for (let i = 0; i <= flutes * 4; i++) {
    const a = (i / (flutes * 4)) * 2 * Math.PI;
    const q = r * (1 - (isChrome ? 0.02 : 0.05) * (0.5 + 0.5 * Math.cos(a * flutes)));
    if (i) outline.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else outline.moveTo(q, 0);
  }
  put(g, mesh(new T.ExtrudeGeometry(outline, { depth: height * 0.72, bevelEnabled: true, bevelSize: r * 0.09, bevelThickness: r * 0.14, bevelOffset: -r * 0.09, bevelSegments: 3 }), body), 0, 0, r * 0.1);
  const top = height * 0.72 + r * 0.24;
  const cap = insert
    ? physical({ color: insert, metalness: 0.6, roughness: 0.32 })
    : kind === "black"
      ? physical({ color: "#3c3d42", metalness: 0.85, roughness: 0.34 })
      : kind === "cream"
        ? body
        : physical({ color: "#c9ccd1", metalness: 1, roughness: 0.24 });
  put(g, turned([[0, r * 0.07], [r * 0.5, r * 0.055], [r * 0.74, r * 0.03], [r * 0.8, 0]], cap), 0, 0, top);
  g.userData.top = top + r * 0.1;
  return g;
}

/** A knob with its scale marker: `valueDrop` is how far below its centre a value may be printed. */
export function placeKnob(parent: T.Object3D, id: string, x: number, y: number, z: number, r: number, kind: KnobKind, insert?: string | null, valueDrop?: number) {
  const k = put(parent, knob(r, kind, insert), x, y, z);
  markSpot(parent, id, x, y, z + (k.userData.top as number), r, r, valueDrop);
}

export function scale(g: Ctx, x: number, y: number, r: number, color: string, weight = 1) {
  g.strokeStyle = color;
  g.lineWidth = 0.55 * weight;
  for (let i = 0; i <= 10; i++) {
    const a = ((-225 + 27 * i) * Math.PI) / 180;
    const end = r * (i % 5 ? 1.43 : 1.53);
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
    g.lineTo(x + Math.cos(a) * end, y + Math.sin(a) * end);
    g.stroke();
  }
}

export function contactShadow(g: Ctx, x: number, y: number, r: number, alpha = 0.5) {
  const q = g.createRadialGradient(x, y, r * 0.7, x, y, r * 1.65);
  q.addColorStop(0, `rgba(0,0,0,${alpha})`);
  q.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = q;
  g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
}

export function footswitch(r: number) {
  const g = new T.Group();
  put(g, cylinder(r * 1.5, r * 1.55, 1, steel), 0, 0, 0.5);
  const nut = cylinder(r * 1.28, r * 1.28, 2.6, chrome, 6);
  nut.rotation.y = 0.3;
  put(g, nut, 0, 0, 2.2);
  put(g, turned([[0, 7.4], [r * 0.55, 7.2], [r * 0.86, 6.5], [r * 0.96, 5.4], [r * 0.96, 0]], chrome), 0, 0, 2.5);
  return g;
}

const LENS = physical({ color: "#4a1613", roughness: 0.18, clearcoat: 1 });

export function placeLed(parent: T.Object3D, id: string, x: number, y: number, z: number, r = 2.5) {
  const g = put(parent, new T.Group(), x, y, z);
  put(g, turned([[r * 0.95, 1.7], [r * 1.25, 1.7], [r * 1.6, 0.5], [r * 1.65, 0]], chrome), 0, 0);
  const lens = put(g, mesh(new T.SphereGeometry(r, 24, 16), LENS.clone()), 0, 0, 0.9);
  lens.scale.z = 0.8;
  markSpot(parent, id, x, y, z + 2.4, r);
}

export function screw(r = 2.1, material: T.Material = steel) {
  const g = new T.Group();
  put(g, turned([[0, 0.9], [r * 0.7, 0.75], [r, 0.1], [r, 0]], material), 0, 0);
  const a = random() * 3;
  for (const turn of [0, Math.PI / 2]) {
    const slot = put(g, mesh(new T.BoxGeometry(r * 1.25, r * 0.26, 0.5), hole), 0, 0, 0.75);
    slot.rotation.z = a + turn;
  }
  return g;
}

export function jack(r = 4.2) {
  const g = new T.Group();
  put(g, cylinder(r * 1.3, r * 1.3, 1.8, chrome, 6), 0, 0, 0.9);
  put(g, turned([[r * 0.55, 2.8], [r * 0.92, 2.8], [r * 0.98, 2.2], [r * 0.98, 0]], steel), 0, 0, 1);
  put(g, cylinder(r * 0.56, r * 0.56, 0.4, hole), 0, 0, 3.2);
  return g;
}

export function batSwitch() {
  const g = new T.Group();
  put(g, cylinder(3.1, 3.1, 1.4, chrome, 6), 0, 0, 0.7);
  put(g, cylinder(1.9, 2.1, 2, steel), 0, 0, 2);
  const lever = put(g, new T.Group(), 0, 0, 2);
  lever.add(turned([[0, 9.5], [1.1, 9.2], [1.35, 8.2], [0.75, 0]], chrome));
  lever.rotation.x = -0.5;
  return g;
}

export function sideJacks(parent: T.Object3D, w: number, y: number, z: number) {
  for (const side of [-1, 1]) {
    const j = new T.Group();
    j.add(jack(4));
    j.rotation.y = (side * Math.PI) / 2;
    put(parent, j, side * (w / 2 - 3), y, z);
  }
}

export const rubberPad = (w: number, h: number) => box(w, h, 2.4, 4, 0.9, rubber);
