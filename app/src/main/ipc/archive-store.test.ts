import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ARCHIVE_MAX_BYTES, parseArchiveRename, parseArchiveUpload, type ArchiveUpload } from "@shared/host/archive";
import { ArchiveStore } from "./archive-store";

let dir: string;
let store: ArchiveStore;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "pedal-archive-"));
  store = new ArchiveStore(dir);
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const upload = (over: Partial<ArchiveUpload> = {}): ArchiveUpload => ({
  device: "gp200",
  kind: "ir",
  slot: 3,
  name: "V30 SM57",
  source: { kind: "file", label: "v30.wav" },
  bytes: new Uint8Array([1, 2, 3, 4]),
  ...over,
});
const at = (minute: number) => new Date(Date.UTC(2026, 11, 24, 12, minute));

describe("ArchiveStore", () => {
  it("keeps the bytes and the details of an upload across a restart", async () => {
    const saved = await store.recordUpload(upload(), at(0));
    const reopened = new ArchiveStore(dir);
    expect(await reopened.list()).toEqual([saved]);
    expect(saved).toMatchObject({ device: "gp200", kind: "ir", slot: 3, name: "V30 SM57", size: 4, uploadedAt: at(0).toISOString(), source: { kind: "file", label: "v30.wav" } });
    expect([...(await reopened.read(saved.sha256))!]).toEqual([1, 2, 3, 4]);
  });

  it("stores equal contents once and keeps every upload, newest first", async () => {
    await store.recordUpload(upload({ slot: 3 }), at(0));
    await store.recordUpload(upload({ slot: 4 }), at(1));
    await store.recordUpload(upload({ slot: 3, bytes: new Uint8Array([9]) }), at(2));
    expect((await store.list()).map((e) => [e.slot, e.size])).toEqual([[3, 1], [4, 4], [3, 4]]);
    expect(await readdir(join(dir, "files"))).toHaveLength(2);
  });

  it("keeps uploads recorded at the same moment apart", async () => {
    await Promise.all(Array.from({ length: 10 }, () => store.recordUpload(upload(), at(0))));
    expect(await store.list()).toHaveLength(10);
  });

  it("renames only the latest upload of that slot, and only when it had the old name", async () => {
    await store.recordUpload(upload({ name: "Old" }), at(0));
    await store.recordUpload(upload({ name: "New" }), at(1));
    await store.recordUpload(upload({ name: "New", device: "gp50" }), at(2));
    await store.renameSlot({ device: "gp200", kind: "ir", slot: 3, from: "New", to: "Renamed" });
    await store.renameSlot({ device: "gp200", kind: "ir", slot: 3, from: "Old", to: "Wrong" });
    expect((await store.list()).map((e) => [e.device, e.name])).toEqual([["gp50", "New"], ["gp200", "Renamed"], ["gp200", "Old"]]);
  });

  it("skips damaged records and replaces a damaged file on the next upload", async () => {
    const saved = await store.recordUpload(upload(), at(0));
    await writeFile(join(dir, "uploads", "broken.json"), "{");
    await writeFile(join(dir, "uploads", "other.json"), JSON.stringify({ ...saved, id: "../other" }));
    await writeFile(join(dir, "files", `${saved.sha256}.bin`), new Uint8Array([0]));
    expect(await store.list()).toEqual([saved]);
    expect(await store.read(saved.sha256)).toBeNull();
    await store.recordUpload(upload(), at(1));
    expect([...(await store.read(saved.sha256))!]).toEqual([1, 2, 3, 4]);
  });

  it("rejects when the file can't be saved and leaves no record or temporary file", async () => {
    const saved = await store.recordUpload(upload({ bytes: new Uint8Array([7]) }), at(0));
    const target = join(dir, "files", `${saved.sha256}.bin`);
    await rm(target);
    await mkdir(join(target, "in-the-way"), { recursive: true });
    await expect(store.recordUpload(upload({ bytes: new Uint8Array([7]) }), at(1))).rejects.toThrow();
    expect(await store.list()).toHaveLength(1);
    expect(await readdir(join(dir, "files"))).toEqual([`${saved.sha256}.bin`]);
  });

  it("lists only uploads whose file is still there and whole", async () => {
    const whole = await store.recordUpload(upload({ slot: 1, bytes: new Uint8Array([1]) }), at(0));
    const gone = await store.recordUpload(upload({ slot: 2, bytes: new Uint8Array([2]) }), at(1));
    const cut = await store.recordUpload(upload({ slot: 3, bytes: new Uint8Array([3, 3]) }), at(2));
    await rm(join(dir, "files", `${gone.sha256}.bin`));
    await writeFile(join(dir, "files", `${cut.sha256}.bin`), new Uint8Array([3]));
    expect(await store.listUploads()).toEqual([whole]);
  });

  it("reads nothing outside its folder", async () => {
    expect(await store.read("../../etc/passwd")).toBeNull();
  });
});

describe("archive input", () => {
  it("accepts a valid upload and drops a source it doesn't know", () => {
    expect(parseArchiveUpload(upload())).toEqual(upload());
    expect(parseArchiveUpload({ ...upload(), source: { kind: "web", label: "x" } })?.source).toBeNull();
  });

  it.each([
    ["an unknown model", { device: "gp9" }],
    ["an unknown kind", { kind: "preset" }],
    ["a slot the model doesn't have", { slot: 20 }],
    ["a negative slot", { slot: -1 }],
    ["no bytes", { bytes: new Uint8Array() }],
    ["too many bytes", { bytes: new Uint8Array(ARCHIVE_MAX_BYTES + 1) }],
    ["bytes of another type", { bytes: [1, 2] }],
    ["a name of another type", { name: 5 }],
  ])("refuses %s", (_what, over) => {
    expect(parseArchiveUpload({ ...upload(), ...over })).toBeNull();
  });

  it("refuses a rename of a slot the model doesn't have", () => {
    expect(parseArchiveRename({ device: "gp200", kind: "snaptone", slot: 10, from: "a", to: "b" })).toBeNull();
    expect(parseArchiveRename({ device: "gp50", kind: "snaptone", slot: 50, from: "a", to: "b" })).not.toBeNull();
  });
});
