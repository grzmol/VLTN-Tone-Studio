import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import type { Screen } from "@/state/nav";

let watching: Promise<void> | null = null;

/** Starts the open song's automatic analysis (spec 80), once. The Song screen waits for it, so no song opens unwatched. */
export function startSongWatch(): Promise<void> {
  watching ??= import("@/song/analysis/song-runner-app").then((m) => void m.watchSongs());
  return watching;
}

const LOADERS: Record<Screen, () => Promise<{ default: ComponentType }>> = {
  rig: () => import("@/screens/rig/RigScreen").then((m) => ({ default: m.RigScreen })),
  library: () => import("@/screens/library/LibraryScreen").then((m) => ({ default: m.LibraryScreen })),
  tones: () => import("@/screens/tones/TonesScreen").then((m) => ({ default: m.TonesScreen })),
  device: () => import("@/screens/device/DeviceScreen").then((m) => ({ default: m.DeviceScreen })),
  capture: () => import("@/screens/capture/CaptureEditorScreen").then((m) => ({ default: m.CaptureEditorScreen })),
  song: async () => {
    const [m] = await Promise.all([import("@/screens/song/SongScreen"), startSongWatch()]);
    return { default: m.SongScreen };
  },
  setlist: () => import("@/screens/setlist/SetlistScreen").then((m) => ({ default: m.SetlistScreen })),
};

const names = Object.keys(LOADERS) as Screen[];

export const SCREENS = Object.fromEntries(names.map((s) => [s, lazy(LOADERS[s])])) as Record<Screen, LazyExoticComponent<ComponentType>>;

const whenIdle = (run: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(run, { timeout: 3000 }) : setTimeout(run, 500));

/** Loads the other screens one by one once the first one is up, so opening them later does not wait. */
export function preloadScreens(): void {
  whenIdle(async () => {
    await startSongWatch().catch(() => {});
    for (const s of names) await LOADERS[s]().catch(() => {});
  });
}
