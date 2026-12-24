import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { profileFor } from "@shared/devices";
import { host } from "@/host";
import { getDriver, useDevice } from "./device";
import { SUPPORTED_DEVICE_KEYS } from "./driver/types";

vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(resolve(`.${decodeURIComponent(url)}`))));

const store = () => useDevice.getState();
const record = vi.spyOn(host.archive, "recordUpload");
const rename = vi.spyOn(host.archive, "renameSlot");
const source = { kind: "file" as const, label: "cab.wav" };

async function connect(key: (typeof SUPPORTED_DEVICE_KEYS)[number]) {
  await store().connect("mock", { mockDevice: key });
  useDevice.setState({ mode: "webmidi" });
  return new Uint8Array(new Int32Array(profileFor(key).userIr.samples).fill(1000).buffer);
}

beforeEach(() => {
  record.mockReset().mockResolvedValue({} as never);
  rename.mockReset().mockResolvedValue();
  useDevice.setState({ archiveFailure: null, archiveVersion: 0 });
});
afterEach(async () => {
  useDevice.setState({ mode: "mock" });
  await store().disconnect();
});

describe("copies of uploads", () => {
  it.each(SUPPORTED_DEVICE_KEYS)("keeps a User IR written to a %s", async (key) => {
    const data = await connect(key);
    const name = await store().uploadUserIr(2, "Cab", data, { source });
    expect(record).toHaveBeenCalledExactlyOnceWith({ device: key, kind: "ir", slot: 2, name, source, bytes: data });
    expect(store().archiveFailure).toBeNull();
    expect(store().archiveVersion).toBe(1);
  }, 30_000);

  it("keeps a SnapTone under the name the pedal gave it", async () => {
    await connect("gp5");
    vi.spyOn(getDriver()!, "uploadSnapTone").mockResolvedValue("STORED");
    await store().uploadSnapTone(50, "Asked", new Uint8Array([5]));
    expect(record).toHaveBeenCalledExactlyOnceWith({ device: "gp5", kind: "snaptone", slot: 50, name: "STORED", source: null, bytes: new Uint8Array([5]) });
  }, 30_000);

  it("keeps nothing when the pedal refuses the upload", async () => {
    const data = await connect("gp200");
    vi.spyOn(getDriver()!, "uploadUserIr").mockRejectedValue(new Error("no reply"));
    await expect(store().uploadUserIr(2, "Cab", data)).rejects.toThrow("no reply");
    expect(record).not.toHaveBeenCalled();
  }, 30_000);

  it("keeps the copy when only the slot list read after the upload fails", async () => {
    const data = await connect("gp200");
    vi.spyOn(getDriver()!, "readUserIRs").mockRejectedValue(new Error("unplugged"));
    await expect(store().uploadUserIr(2, "Cab", data)).rejects.toThrow("unplugged");
    expect(record).toHaveBeenCalledOnce();
  }, 30_000);

  it("reports a copy that can't be saved without failing the upload", async () => {
    const data = await connect("gp200");
    record.mockRejectedValue(new Error("disk full"));
    await expect(store().uploadUserIr(2, "Cab", data)).resolves.toBe("Cab");
    expect(store().archiveFailure).toEqual({ name: "Cab", message: "disk full" });
    expect(store().busy).toBeNull();
  }, 30_000);

  it("keeps nothing from the simulator", async () => {
    const data = await connect("gp200");
    useDevice.setState({ mode: "mock" });
    await store().uploadUserIr(2, "Cab", data);
    expect(record).not.toHaveBeenCalled();
  }, 30_000);

  it("passes on the old and the new name of a renamed slot", async () => {
    const data = await connect("gp200");
    await store().uploadUserIr(2, "Cab", data);
    await store().renameToneSlot("ir", 2, "Better Cab");
    expect(rename).toHaveBeenCalledExactlyOnceWith({ device: "gp200", kind: "ir", slot: 2, from: "Cab", to: "Better Cab" });
  }, 30_000);
});
