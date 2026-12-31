import * as T from "three";

let seed = 7;
export const reseed = () => void (seed = 7);
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export type Draw = (g: OffscreenCanvasRenderingContext2D, w: number, h: number) => void;

export function canvas(w: number, h: number, draw: Draw): OffscreenCanvas {
  const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const g = c.getContext("2d");
  if (!g) throw new Error("No 2D canvas in this worker, so gear textures cannot be drawn");
  draw(g, c.width, c.height);
  return c;
}

export function texture(source: OffscreenCanvas, { tile = 0, color = false } = {}): T.CanvasTexture<OffscreenCanvas> {
  const t = new T.CanvasTexture(source);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  if (tile) t.repeat.set(1 / tile, 1 / tile);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function speckle(g: OffscreenCanvasRenderingContext2D, w: number, count: number, radius: () => number, fill: () => string) {
  for (let i = 0; i < count; i++) {
    const x = random() * w;
    const y = random() * w;
    const r = radius();
    const angle = random() * 3;
    g.fillStyle = fill();
    for (const dx of [-w, 0, w])
      for (const dy of [-w, 0, w]) {
        if (x + dx < -20 || x + dx > w + 20 || y + dy < -20 || y + dy > w + 20) continue;
        g.beginPath();
        g.ellipse(x + dx, y + dy, r, r * 0.7, angle, 0, 7);
        g.fill();
      }
  }
}

const lazy = <V>(make: () => V) => {
  let value: V | undefined;
  return () => (value ??= make());
};

const grainCanvas = lazy(() =>
  canvas(512, 512, (g, w) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, w, w);
    speckle(g, w, 9000, () => 1.2 + random() * 2.4, () => (random() > 0.5 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.16)"));
  }),
);
const leatherCanvas = lazy(() =>
  canvas(512, 512, (g, w) => {
    g.fillStyle = "#3a3a3a";
    g.fillRect(0, 0, w, w);
    speckle(g, w, 2600, () => 5 + random() * 8, () => {
      const v = Math.floor(110 + random() * 130);
      return `rgba(${v},${v},${v},.85)`;
    });
  }),
);
const brushedCanvas = lazy(() =>
  canvas(512, 512, (g, w) => {
    g.fillStyle = "#8a8a8a";
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < 5200; i++) {
      const v = random() > 0.5 ? 255 : 0;
      g.fillStyle = `rgba(${v},${v},${v},${random() * 0.13})`;
      g.fillRect(random() * w - 120, Math.floor(random() * w), 60 + random() * 330, 1);
    }
  }),
);
const treadCanvas = lazy(() =>
  canvas(256, 256, (g, w) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, w);
    for (const [x, y, angle] of [[64, 64, 0.785], [192, 64, -0.785], [64, 192, -0.785], [192, 192, 0.785]]) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      const ridge = g.createLinearGradient(0, -11, 0, 11);
      ridge.addColorStop(0, "#000");
      ridge.addColorStop(0.5, "#fff");
      ridge.addColorStop(1, "#000");
      g.fillStyle = ridge;
      g.beginPath();
      g.ellipse(0, 0, 46, 11, 0, 0, 7);
      g.fill();
      g.restore();
    }
  }),
);

export const physical = (o: T.MeshPhysicalMaterialParameters) => new T.MeshPhysicalMaterial(o);

export const chrome = physical({ color: "#d9dce0", metalness: 1, roughness: 0.16 });
export const steel = physical({ color: "#b4b8be", metalness: 1, roughness: 0.32 });
export const brass = physical({ color: "#d8b260", metalness: 1, roughness: 0.26 });
export const black = physical({ color: "#0d0d0f", roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
export const rubber = physical({ color: "#141416", roughness: 0.82 });
export const hole = physical({ color: "#020202", roughness: 1 });
const SHARED = new Set<T.Material>([chrome, steel, brass, black, rubber, hole]);

export function disposeTree(root: T.Object3D) {
  root.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.geometry.dispose();
    const material = node.material as T.MeshPhysicalMaterial;
    if (SHARED.has(material)) return;
    for (const map of new Set([material.map, material.bumpMap, material.roughnessMap, material.emissiveMap])) map?.dispose();
    material.dispose();
  });
}

export const paint = (color: string) =>
  physical({ color, roughness: 0.42, metalness: 0.15, clearcoat: 0.75, clearcoatRoughness: 0.22, bumpMap: texture(grainCanvas(), { tile: 44 }), bumpScale: 5 });

export const brushedMetal = (color: string) =>
  physical({ color, metalness: 0.9, roughness: 0.36, roughnessMap: texture(brushedCanvas(), { tile: 90 }), bumpMap: texture(brushedCanvas(), { tile: 90 }), bumpScale: 0.35 });

export const leather = (color: string) =>
  physical({ color, roughness: 0.58, bumpMap: texture(leatherCanvas(), { tile: 30 }), bumpScale: 2.6, clearcoat: 0.22, clearcoatRoughness: 0.5 });

export const treadPlate = () =>
  physical({ color: "#c4c8ce", metalness: 1, roughness: 0.27, bumpMap: texture(treadCanvas(), { tile: 15 }), bumpScale: 3.2 });

export function tweed(color: string, dark: string, light: string) {
  const weave = canvas(128, 128, (g, w) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, w);
    g.lineWidth = 7;
    for (let i = -8; i < 16; i++) {
      g.strokeStyle = i % 2 ? dark : light;
      g.beginPath();
      g.moveTo(i * 16, 0);
      g.lineTo(i * 16 + 128, 128);
      g.stroke();
    }
  });
  return physical({ map: texture(weave, { tile: 10, color: true }), bumpMap: texture(weave, { tile: 10 }), bumpScale: 0.8, roughness: 0.5, clearcoat: 0.5 });
}

export function clothMaterial(front: string, back: string, isMesh: boolean) {
  const weave = canvas(128, 128, (g, w) => {
    if (isMesh) {
      g.fillStyle = front;
      g.fillRect(0, 0, w, w);
      g.globalCompositeOperation = "destination-out";
      for (const [x, y] of [[32, 32], [96, 32], [0, 96], [64, 96], [128, 96]]) {
        g.beginPath();
        g.arc(x, y, 21, 0, 7);
        g.fill();
      }
      return;
    }
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const over = (i + j) % 2;
        g.fillStyle = over ? front : back;
        g.fillRect(i * 32 + (over ? 0 : 4), j * 32 + (over ? 4 : 0), over ? 32 : 24, over ? 24 : 32);
      }
  });
  const tile = isMesh ? 5 : 5.4;
  return physical({ map: texture(weave, { tile, color: true }), bumpMap: texture(weave, { tile }), bumpScale: 0.8, transparent: true, alphaTest: 0.3, side: T.DoubleSide, roughness: isMesh ? 0.4 : 0.9, metalness: isMesh ? 0.8 : 0 });
}
