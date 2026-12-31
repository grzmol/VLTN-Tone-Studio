import { useEffect, useSyncExternalStore } from "react";
import type { GearReply, GearRequest } from "./gear-worker";
import { readPicture, savePicture } from "./picture-store";
import type { GearSpec, RenderedGear, Spot } from "./spec";

export interface GearPicture {
  full: string;
  thumb: string;
  w: number;
  h: number;
  spots: Record<string, Spot>;
}

export type RenderGear = (spec: GearSpec) => Promise<RenderedGear>;

interface Job {
  key: string;
  spec: GearSpec;
  wanted: number;
  isLarge: boolean;
}

function workerRenderer(): RenderGear {
  const worker = new Worker(new URL("./gear-worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, { resolve: (gear: RenderedGear) => void; reject: (e: Error) => void }>();
  let nextId = 0;
  worker.onmessage = ({ data }: MessageEvent<GearReply>) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    if ("gear" in data) job?.resolve(data.gear);
    else job?.reject(new Error(data.error));
  };
  worker.onerror = (e) => {
    for (const job of waiting.values()) job.reject(new Error(`Gear renderer worker failed: ${e.message}`));
    waiting.clear();
  };
  return (spec) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, spec } satisfies GearRequest);
    });
}

/**
 * Pictures of the gear by the spec they show: from memory, else from the saved ones, else rendered one at a time with the large
 * ones first. After a failed render the drawings stay, and nothing else is rendered until the app starts again.
 */
export class GearPictures {
  readonly #ready = new Map<string, GearPicture>();
  readonly #jobs = new Map<string, Job>();
  readonly #listeners = new Set<() => void>();
  #render: RenderGear | null = null;
  #isWorking = false;
  #hasFailed = false;

  constructor(
    private readonly startRenderer: () => RenderGear,
    private readonly saved = { read: readPicture, save: savePicture },
  ) {}

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  get = (key: string): GearPicture | null => this.#ready.get(key) ?? null;

  /** Asks for a picture; the returned function withdraws the request if it has not started. */
  request(key: string, spec: GearSpec, isLarge: boolean): () => void {
    if (this.#ready.has(key) || this.#hasFailed) return () => {};
    const job = this.#jobs.get(key) ?? { key, spec, wanted: 0, isLarge };
    job.wanted++;
    job.isLarge ||= isLarge;
    this.#jobs.set(key, job);
    void this.#work();
    return () => {
      if (--job.wanted === 0 && this.#jobs.get(key) === job) this.#jobs.delete(key);
    };
  }

  #next(): Job | undefined {
    const jobs = [...this.#jobs.values()];
    return jobs.find((j) => j.isLarge) ?? jobs[0];
  }

  async #work(): Promise<void> {
    if (this.#isWorking) return;
    this.#isWorking = true;
    try {
      // Let every drawing of this screen ask first, so the large ones go before the thumbnails.
      await Promise.resolve();
      for (let job = this.#next(); job; job = this.#next()) {
        this.#jobs.delete(job.key);
        this.#show(job.key, await this.#picture(job));
      }
    } catch (e) {
      this.#hasFailed = true;
      this.#jobs.clear();
      console.warn("Gear pictures are off until the app restarts; the drawings are shown instead.", e);
    } finally {
      this.#isWorking = false;
    }
  }

  async #picture({ key, spec }: Job): Promise<RenderedGear> {
    const found = await this.saved.read(key).catch(() => undefined);
    if (found) return found;
    this.#render ??= this.startRenderer();
    const gear = await this.#render(spec);
    void this.saved.save(key, gear).catch((e: unknown) => console.warn("A gear picture could not be saved; it will be rendered again next time.", e));
    return gear;
  }

  #show(key: string, { full, thumb, w, h, spots }: RenderedGear) {
    this.#ready.set(key, { full: URL.createObjectURL(full), thumb: URL.createObjectURL(thumb), w, h, spots });
    for (const listener of this.#listeners) listener();
  }
}

const canRender = typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof indexedDB !== "undefined";
const pictures = new GearPictures(workerRenderer);

export function useGearPicture(spec: GearSpec | undefined, isLarge: boolean): GearPicture | null {
  const key = spec && canRender ? JSON.stringify(spec) : "";
  const picture = useSyncExternalStore(pictures.subscribe, () => pictures.get(key));
  useEffect(() => (key ? pictures.request(key, JSON.parse(key) as GearSpec, isLarge) : undefined), [key, isLarge]);
  return picture;
}
