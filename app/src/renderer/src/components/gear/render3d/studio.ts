import * as T from "three";
import { canvas, disposeTree, reseed } from "./materials";
import { buildGear } from "./gear";
import type { GearSpec, RenderedGear, Spot } from "./spec";

const FULL_WIDTH: Record<GearSpec["kind"], number> = { pedal: 760, capture: 760, amp: 1700, strip: 2400, unit: 900, cab: 1100 };
const THUMB_WIDTH: Record<GearSpec["kind"], number> = { pedal: 220, capture: 220, amp: 420, strip: 600, unit: 300, cab: 340 };
const SUPERSAMPLING = 2;
const SCAN_WIDTH = 480;

function reflections(renderer: T.WebGLRenderer): T.Texture {
  const room = new T.Scene();
  room.background = new T.Color("#24262a");
  const softbox = (w: number, h: number, x: number, y: number, z: number, power: number, color = "#fff") => {
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  };
  softbox(9, 5, -4, 8, 5, 9);
  softbox(2.4, 9, -10, 1, 4, 6, "#fff3e4");
  softbox(1.6, 9, 10, 1, 3, 5, "#e6f0ff");
  softbox(16, 7, -1, 4.5, 12, 2.1, "#fffaf2");
  softbox(16, 1.7, 0, 0, 12, 3.1);
  softbox(16, 3.4, 0, -2.9, 12.2, 1.7);
  softbox(14, 3, 0, -8, 4, 0.4);
  return new T.PMREMGenerator(renderer).fromScene(room, 0.015).texture;
}

interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The drawn part of the picture, found on a small copy because reading back every pixel is slow. */
function drawnArea(source: OffscreenCanvas): Crop {
  const k = SCAN_WIDTH / source.width;
  const small = canvas(SCAN_WIDTH, source.height * k, (g, w, h) => g.drawImage(source, 0, 0, w, h));
  const g = small.getContext("2d");
  if (!g) throw new Error("No 2D canvas in this worker, so the gear picture cannot be cropped");
  const { data } = g.getImageData(0, 0, small.width, small.height);
  let [left, right, top, bottom] = [small.width, 0, small.height, 0];
  for (let y = 0; y < small.height; y++)
    for (let x = 0; x < small.width; x++)
      if (data[(y * small.width + x) * 4 + 3] > 12) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  if (right <= left || bottom <= top) throw new Error("The gear renderer returned an empty picture");
  return { x: left / k, y: top / k, w: (right - left + 1) / k, h: (bottom - top + 1) / k };
}

export class GearStudio {
  readonly #canvas = new OffscreenCanvas(16, 16);
  readonly #renderer: T.WebGLRenderer;
  readonly #reflections: T.Texture;

  constructor() {
    this.#renderer = new T.WebGLRenderer({ canvas: this.#canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = T.PCFShadowMap;
    this.#renderer.toneMapping = T.NeutralToneMapping;
    this.#renderer.toneMappingExposure = 1.02;
    this.#renderer.setClearColor(0, 0);
    this.#reflections = reflections(this.#renderer);
  }

  async shoot(spec: GearSpec): Promise<RenderedGear> {
    reseed();
    const gear = buildGear(spec);
    try {
      const camera = this.#draw(gear, FULL_WIDTH[spec.kind] * (spec.kind === "strip" ? 1.5 : SUPERSAMPLING));
      const crop = drawnArea(this.#canvas);
      const w = FULL_WIDTH[spec.kind];
      const h = Math.round((w * crop.h) / crop.w);
      const [full, thumb] = await Promise.all([this.#print(crop, w, 0.84), this.#print(crop, THUMB_WIDTH[spec.kind], 0.8)]);
      return { full, thumb, w, h, spots: this.#spots(gear, camera, crop) };
    } finally {
      disposeTree(gear);
    }
  }

  #draw(gear: T.Group, width: number): T.PerspectiveCamera {
    const scene = new T.Scene();
    scene.environment = this.#reflections;
    scene.environmentIntensity = 0.62;
    scene.add(gear);
    const bounds = new T.Box3().setFromObject(gear);
    const centre = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    const span = Math.max(size.x, size.y);

    const key = new T.SpotLight("#fff4e6", span * span * 19, 0, 0.62, 0.6, 2);
    key.position.set(centre.x - span * 0.8, centre.y + span * 1.55, span * 1.75);
    key.target.position.copy(centre);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(span > 500 ? 4096 : 2048);
    key.shadow.camera.near = span * 0.4;
    key.shadow.camera.far = span * 5;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.25;
    key.shadow.radius = 3;
    const fill = new T.DirectionalLight("#dbe8ff", 0.5);
    fill.position.set(span, span * 0.2, span);
    scene.add(key, key.target, fill);

    const elevation = span > 500 ? 0.1 : span > 220 ? 0.2 : 0.27;
    const distance = span * 4.6;
    const camera = new T.PerspectiveCamera(20, (size.x + 40) / (size.y + size.z * 0.3 + 40), span * 2, span * 8);
    camera.position.set(centre.x, centre.y + Math.sin(elevation) * distance, centre.z + Math.cos(elevation) * distance);
    camera.lookAt(centre);
    camera.fov = 2 * Math.atan((size.y / 2 + size.z * 0.2 + 18) / distance) * (180 / Math.PI) * 1.02;
    camera.updateProjectionMatrix();

    this.#renderer.setPixelRatio(1);
    this.#renderer.setSize(width, Math.round(width / camera.aspect), false);
    this.#renderer.render(scene, camera);
    key.shadow.map?.dispose();
    return camera;
  }

  #print(crop: Crop, width: number, quality: number): Promise<Blob> {
    const out = canvas(width, (width * crop.h) / crop.w, (g, w, h) => {
      g.imageSmoothingQuality = "high";
      g.drawImage(this.#canvas, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    });
    return out.convertToBlob({ type: "image/webp", quality });
  }

  #spots(gear: T.Group, camera: T.PerspectiveCamera, crop: Crop): Record<string, Spot> {
    const spots: Record<string, Spot> = {};
    gear.updateMatrixWorld(true);
    gear.traverse((node) => {
      const mark = node.userData.spot as { id: string; rx: number; ry: number; valueDrop?: number } | undefined;
      if (!mark) return;
      const at = (dx: number, dy: number) => {
        const v = node.localToWorld(new T.Vector3(dx, dy, 0)).project(camera);
        return { x: (((v.x + 1) / 2) * this.#canvas.width - crop.x) / crop.w, y: (((1 - v.y) / 2) * this.#canvas.height - crop.y) / crop.h };
      };
      const centre = at(0, 0);
      spots[mark.id] = { ...centre, rx: at(mark.rx, 0).x - centre.x, ry: centre.y - at(0, mark.ry).y, ...(mark.valueDrop ? { valueY: at(0, -mark.valueDrop).y } : {}) };
    });
    return spots;
  }
}
