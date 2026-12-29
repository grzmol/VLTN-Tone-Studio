import type { DeviceKey } from "@shared/devices";
import { latestInSlot, type ArchiveEntry, type ArchiveKind } from "@shared/host/archive";
import { isEmptySlot } from "@shared/tone3000";
import type { SlotName } from "@/state/device-types";

export type SlotCopy = { state: "kept" | "other"; entry: ArchiveEntry } | { state: "none" };

export function slotCopy(copies: readonly ArchiveEntry[], device: DeviceKey | null, kind: ArchiveKind, slot: SlotName): SlotCopy | null {
  if (isEmptySlot(slot)) return null;
  const entry = latestInSlot(copies, device, kind, slot.slot);
  if (entry?.name.trim() === slot.name.trim()) return { state: "kept", entry };
  if (slot.kind === "unknown") return null;
  return entry ? { state: "other", entry } : { state: "none" };
}

export function describeCopy(copy: SlotCopy): string {
  if (copy.state === "none") return "Tone Studio has no copy of it, so keep the original file";
  const { entry } = copy;
  const date = new Date(entry.uploadedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  if (copy.state === "other") return `Tone Studio may not have a copy of it: the last one it wrote here was ${entry.name}, on ${date}`;
  return `Tone Studio has a copy from ${date}${entry.source ? ` (${entry.source.label})` : ""}. Matched by name: the pedal can't send its contents back to check`;
}
