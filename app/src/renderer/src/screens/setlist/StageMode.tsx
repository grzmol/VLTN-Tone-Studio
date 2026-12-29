import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { requestPresetSwitch } from "@/app/preset-switch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useDevice } from "@/state/device";
import { DEFAULT_DEVICE, pedalName, profileOrDefault } from "@/state/device-model";
import { drift, indexOfSlot, stepIndex } from "./setlist";
import { useSetlists } from "./store";

const SWITCH_COOLDOWN_MS = 0;
const MANUAL_LOCK_MS = 120;

function bankLetter(index: number): string {
  if (index < 0) return "-";
  let n = index;
  let out = "";
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/**
 * Full-window stage view with virtual A-Z banks derived from the active setlist.
 * Tracks hardware GP-5 slot changes via useDevice instead of WebMIDI,
 * using a short lock window so our own requestPresetSwitch echo doesn't double-step.
 */
export function StageMode() {
  const stage = useSetlists((s) => s.stage);
  const lists = useSetlists((s) => s.setlists);
  const currentId = useSetlists((s) => s.currentId);
  const device = useDevice((s) => s.device) ?? DEFAULT_DEVICE;
  const slot = useDevice((s) => s.slot);
  const names = useDevice((s) => s.names);
  const connected = useDevice((s) => s.status === "connected");
  const busy = useDevice((s) => s.busy !== null);
  const unsavedChanges = useDevice((s) => s.unsavedChanges);

  const list = useMemo(
    () => lists.find((l) => l.id === currentId && l.device === device),
    [lists, currentId, device],
  );
  const items = useMemo(() => list?.items ?? [], [list]);
  const canStep = connected && !busy && items.length > 0;

  const [cursor, setCursor] = useState(0);

  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const connectedRef = useRef(connected);
  connectedRef.current = connected;

  const busyRef = useRef(busy);
  busyRef.current = busy;

  const unsavedRef = useRef(unsavedChanges);
  unsavedRef.current = unsavedChanges;

  const activeListIdRef = useRef<string | null>(null);
  const prevSlotRef = useRef<number | null>(slot);
  const lastSwitchAtRef = useRef(0);
  const manualLockUntilRef = useRef(0);
  const switchingRef = useRef(false);
  const entrySyncedRef = useRef(false);

  // Leave stage mode if the active setlist disappears.
  useEffect(() => {
    if (stage && !list) useSetlists.getState().setStage(false);
  }, [stage, list]);

  // Reset bank cursor and jump to the first preset of the setlist on entry.
  useEffect(() => {
    if (!stage || !list) {
      activeListIdRef.current = null;
      entrySyncedRef.current = false;
      return;
    }

    const listChanged = activeListIdRef.current !== list.id;
    if (listChanged) {
      activeListIdRef.current = list.id;
      entrySyncedRef.current = false;
      setCursor(0);
    }

    if (!entrySyncedRef.current && connected && items.length > 0) {
      entrySyncedRef.current = true;
      const first = items[0];
      const now = performance.now();
      lastSwitchAtRef.current = now;
      manualLockUntilRef.current = now + MANUAL_LOCK_MS;
      switchingRef.current = true;
      prevSlotRef.current = first.slot;
      setCursor(0);

      void (async () => {
        try {
          if (useDevice.getState().slot !== first.slot) {
            await requestPresetSwitch(first.slot);
          }
          const actualSlot = useDevice.getState().slot;
          prevSlotRef.current = actualSlot;
          const matched = actualSlot !== null ? indexOfSlot(itemsRef.current, actualSlot) : -1;
          if (matched >= 0) setCursor(matched);
        } finally {
          switchingRef.current = false;
          manualLockUntilRef.current = performance.now() + MANUAL_LOCK_MS;
        }
      })();
    }
  }, [stage, list, connected, items]);

  const goToIndex = async (targetIndex: number) => {
    const currentItems = itemsRef.current;
    if (!connectedRef.current || busyRef.current || switchingRef.current || currentItems.length === 0) return;

    const now = performance.now();
    if (SWITCH_COOLDOWN_MS > 0 && now - lastSwitchAtRef.current < SWITCH_COOLDOWN_MS) return;

    const normalized = ((targetIndex % currentItems.length) + currentItems.length) % currentItems.length;
    const target = currentItems[normalized];
    if (!target) return;

    if (unsavedRef.current > 0) {
      await requestPresetSwitch(target.slot);
      return;
    }

    lastSwitchAtRef.current = now;
    manualLockUntilRef.current = now + MANUAL_LOCK_MS;
    switchingRef.current = true;
    prevSlotRef.current = target.slot;
    setCursor(normalized);

    try {
      await requestPresetSwitch(target.slot);
      const actualSlot = useDevice.getState().slot;
      prevSlotRef.current = actualSlot;
      const matched = actualSlot !== null ? indexOfSlot(currentItems, actualSlot) : -1;
      setCursor(matched >= 0 ? matched : normalized);
    } finally {
      switchingRef.current = false;
      manualLockUntilRef.current = performance.now() + MANUAL_LOCK_MS;
    }
  };

  const go = async (dir: 1 | -1) => {
    const len = itemsRef.current.length;
    if (len === 0) return;
    const base = cursorRef.current >= 0 && cursorRef.current < len ? cursorRef.current : 0;
    await goToIndex(stepIndex(base, dir, len));
  };

  // Detect physical GP-5 slot changes from useDevice and map direction to A-Z setlist order.
  useEffect(() => {
    if (!stage || !connected || slot === null) {
      prevSlotRef.current = slot;
      return;
    }

    const prev = prevSlotRef.current;
    prevSlotRef.current = slot;

    if (prev === null || prev === slot) return;
    if (busy || switchingRef.current || !entrySyncedRef.current || performance.now() < manualLockUntilRef.current) {
      return;
    }
    if (items.length === 0) return;

    // Detect forward (+1) vs backward (-1), including wrap-around (e.g. 99 -> 0 or 0 -> 99)
    let dir: 1 | -1 = slot > prev ? 1 : -1;
    if (prev >= 90 && slot <= 9) dir = 1;
    else if (prev <= 9 && slot >= 90) dir = -1;

    void go(dir);
  }, [stage, connected, busy, slot, items.length]);

  // Keyboard navigation
  useEffect(() => {
    if (!stage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return useSetlists.getState().setStage(false);
      if (document.querySelector('[role="alertdialog"], [role="dialog"]')) return;
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") void go(1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") void go(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage]);

  // Fullscreen lifecycle
  useEffect(() => {
    if (!stage) return;
    let entered = false;
    const onChange = () => entered && !document.fullscreenElement && useSetlists.getState().setStage(false);
    document.addEventListener("fullscreenchange", onChange);
    void document.documentElement.requestFullscreen?.().then(
      () => (entered = true),
      () => {},
    );
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      entered = false;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [stage]);

  if (!stage || !list) return null;

  const { slotLabel } = profileOrDefault(device);
  const safeCursor = items.length > 0 ? ((cursor % items.length) + items.length) % items.length : -1;
  const current = safeCursor >= 0 ? items[safeCursor] : null;
  const nextIdx = safeCursor >= 0 ? stepIndex(safeCursor, 1, items.length) : -1;
  const next = nextIdx >= 0 ? items[nextIdx] : null;
  const warn = current && drift(current, names).kind !== "ok";
  const bankRange = items.length > 0 ? `${bankLetter(0)}–${bankLetter(items.length - 1)}` : "empty";

  return (
    <div
      role="region"
      aria-label="Stage mode"
      className="fixed inset-x-0 top-[52px] bottom-0 z-40 flex flex-col bg-[var(--enclosure)] p-8 text-silkscreen"
    >
      <div className="flex items-center gap-3 text-silkscreen-3">
        <span className="text-lg font-[650]">{list.name}</span>
        <span className="text-sm">
          {items.length > 0 ? `Bank ${bankRange} · ${safeCursor + 1} of ${items.length}` : "0 presets"}
        </span>
        {!connected && <span className="text-sm text-led-warn">The {pedalName(device)} isn't connected</span>}
        {busy && <span className="text-xs text-silkscreen-3">syncing…</span>}
        <span className="flex-1" />
        <Button variant="ghost" size="icon" aria-label="Leave stage mode" onClick={() => useSetlists.getState().setStage(false)}>
          <XIcon aria-hidden />
        </Button>
      </div>

      <div className="flex flex-1 items-center gap-6">
        <Button
          variant="outline"
          className="h-full max-h-64 w-24"
          aria-label="Previous preset"
          disabled={!canStep}
          onClick={() => void go(-1)}
        >
          <ChevronLeftIcon className="size-10" aria-hidden />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-4 text-center">
          {current ? (
            <>
              <span className="text-2xl font-semibold text-silkscreen-3 tabular-nums">
                {bankLetter(safeCursor)} · {slotLabel(current.slot)}
              </span>
              <h1
                className={cn(
                  "m-0 max-w-full truncate text-[clamp(56px,12vw,180px)] leading-none font-bold tracking-[-0.03em]",
                  warn && "text-led-warn",
                )}
              >
                {current.name}
              </h1>
              {current.note && <p className="m-0 text-3xl text-silkscreen-2">{current.note}</p>}
            </>
          ) : (
            <h1 className="m-0 text-5xl font-bold text-silkscreen-3">
              {connected ? "Press → to start the setlist" : "Waiting for the pedal"}
            </h1>
          )}
        </div>
        <Button
          variant="outline"
          className="h-full max-h-64 w-24"
          aria-label="Next preset"
          disabled={!canStep}
          onClick={() => void go(1)}
        >
          <ChevronRightIcon className="size-10" aria-hidden />
        </Button>
      </div>

      <div className="flex items-baseline justify-center gap-3 text-2xl text-silkscreen-3">
        <span>Next</span>
        {next && <span className="font-semibold text-silkscreen-2">{next.name}</span>}
        {next && (
          <span className="tabular-nums">
            {bankLetter(nextIdx)} · {slotLabel(next.slot)}
          </span>
        )}
      </div>
    </div>
  );
}