import { describe, expect, it } from "vitest";
import type { ArchiveEntry } from "@shared/host/archive";
import type { SlotName } from "@/state/device-types";
import { describeCopy, slotCopy } from "./copies";

const entry = (over: Partial<ArchiveEntry> = {}): ArchiveEntry => ({
  id: "a",
  device: "gp200",
  kind: "ir",
  slot: 2,
  name: "V30",
  source: { kind: "file", label: "v30.wav" },
  sha256: "0".repeat(64),
  size: 4,
  uploadedAt: "2026-12-24T12:00:00.000Z",
  ...over,
});
const slot = (over: Partial<SlotName> = {}): SlotName => ({ slot: 2, name: "V30", kind: "user", ...over });

describe("slotCopy", () => {
  it("finds the copy of a slot by its name, also when the pedal pads it", () => {
    expect(slotCopy([entry()], "gp200", "ir", slot({ name: "V30 " }))).toEqual({ state: "kept", entry: entry() });
  });

  it("goes by the last write to the slot", () => {
    const newer = entry({ id: "b", name: "Greenback", uploadedAt: "2026-12-25T12:00:00.000Z" });
    expect(slotCopy([entry(), newer], "gp200", "ir", slot())).toEqual({ state: "other", entry: newer });
  });

  it.each([
    ["another model", { device: "gp50" as const }],
    ["another kind", { kind: "snaptone" as const }],
    ["another slot", { slot: 3 }],
  ])("ignores a copy from %s", (_what, over) => {
    expect(slotCopy([entry(over)], "gp200", "ir", slot())).toEqual({ state: "none" });
  });

  it("says nothing about empty slots and slots the pedal didn't list", () => {
    expect(slotCopy([entry()], "gp200", "ir", slot({ name: "User IR 3", kind: "empty" }))).toBeNull();
    expect(slotCopy([entry()], "gp200", "ir", slot({ name: "User IR 3", kind: "unknown" }))).toBeNull();
  });
});

describe("describeCopy", () => {
  it("never claims the contents were checked", () => {
    expect(describeCopy({ state: "kept", entry: entry() })).toMatch(/has a copy .*2026.*\(v30\.wav\)\. Matched by name: the pedal can't send its contents back/);
    expect(describeCopy({ state: "other", entry: entry() })).toMatch(/may not have a copy.*V30/);
    expect(describeCopy({ state: "none" })).toMatch(/no copy.*original file/);
  });
});
