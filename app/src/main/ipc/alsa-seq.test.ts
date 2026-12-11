// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seqSysexEvent } from "@shared/host/alsa-seq";

const ipc = vi.hoisted(() => ({ handlers: new Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>() }));
vi.mock("electron", () => ({
  app: {},
  dialog: {},
  ipcMain: { handle: (channel: string, fn: (event: unknown, ...args: unknown[]) => Promise<unknown>) => ipc.handlers.set(channel, fn) },
}));

const { findSeqPort, registerAlsaSeqIpc, writeEvent } = await import("./alsa-seq");

const HEAD = [0xf0, 0x21, 0x25, 0x7e, 0x47, 0x50, 0x2d, 0x32];
const frame = (n: number) => Uint8Array.from([...HEAD, 0x12, ...new Array(n).fill(0), 0xf7]);
const CLIENTS = `Client info
Client   0 : "System" [Kernel Legacy]
  Port   0 : "Timer" (Rwe-) [In/Out]
Client  20 : "FLOW 8" [Kernel Legacy]
  Port   0 : "FLOW 8 MIDI 1" (RWeX) [In/Out]
Client  28 : "GP-200" [Kernel Legacy]
  Port   0 : "GP-200 MIDI 1" (RWeX) [In/Out]
`;

let root: string;
let alsa: { proc: string; seq: string };
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "alsa-seq-"));
  alsa = { proc: join(root, "proc"), seq: join(root, "seq-device") };
  await mkdir(join(alsa.proc, "seq"), { recursive: true });
  await mkdir(join(alsa.proc, "card1"));
  await mkdir(join(alsa.proc, "card3"));
  // card1: another maker's interface; card3: a GP-200 (84ef:002a)
  await writeFile(join(alsa.proc, "card1", "usbid"), "1397:0508\n");
  await writeFile(join(alsa.proc, "card3", "usbid"), "84ef:002a\n");
  await writeFile(join(alsa.proc, "seq", "clients"), CLIENTS);
  await writeFile(alsa.seq, "");
});
afterEach(async () => {
  ipc.handlers.clear();
  await rm(root, { recursive: true, force: true });
});

describe("findSeqPort", () => {
  it("finds the pedal's card by Valeton's USB id and its sequencer client, never another card's", async () => {
    expect(await findSeqPort([0x002a], alsa.proc)).toEqual({ client: 28, port: 0 });
    expect(await findSeqPort([0x002c], alsa.proc)).toBeNull();
    expect(await findSeqPort([0x002a], join(root, "none"))).toBeNull();
  });
});

describe("writeEvent", () => {
  it("retries while the sequencer's pool is full and gives up after the timeout", async () => {
    const eagain = Object.assign(new Error("EAGAIN"), { code: "EAGAIN" });
    const ev = new Uint8Array(40);
    let calls = 0;
    await writeEvent(async (b) => (++calls < 3 ? Promise.reject(eagain) : b.length), ev, { retryMs: 0 });
    expect(calls).toBe(3);
    let t = 0;
    await expect(writeEvent(() => Promise.reject(eagain), ev, { timeoutMs: 5, retryMs: 0, now: () => (t += 10) })).rejects.toThrow(/stayed full/);
    await expect(writeEvent(() => Promise.reject(Object.assign(new Error("gone"), { code: "ENODEV" })), ev)).rejects.toThrow(/^gone$/);
    await expect(writeEvent(async () => 28, ev)).rejects.toThrow(/took 28 of 40/);
  });
});

// Opens a plain file as the "sequencer", which needs POSIX open flags.
describe.runIf(process.platform === "linux")("the alsaSeq IPC", () => {
  const sender = { on: vi.fn() };
  const mainFrame = {};
  const window = { webContents: Object.assign(sender, { mainFrame }) };
  const event = { sender, senderFrame: mainFrame };
  const call = (channel: string, ...args: unknown[]) => ipc.handlers.get(channel)!(event, ...args) as Promise<{ ok: boolean; data?: unknown; error?: { code: string; message: string } }>;

  beforeEach(() => {
    registerAlsaSeqIpc(() => window as never, alsa);
  });

  it("opens the GP-200's port and writes each frame as one event, in order", async () => {
    const opened = await call("alsaSeq:openOutput", "gp200");
    expect(opened).toEqual({ ok: true, data: { id: expect.any(Number), port: "28:0" } });
    const id = (opened.data as { id: number }).id;
    const [a, b] = [frame(300), frame(10)];
    const writes = await Promise.all([call("alsaSeq:write", id, a), call("alsaSeq:write", id, b)]);
    expect(writes.every((w) => w.ok)).toBe(true);
    const dest = { client: 28, port: 0 };
    expect([...(await readFile(alsa.seq))]).toEqual([...seqSysexEvent(dest, a), ...seqSysexEvent(dest, b)]);
    expect(await call("alsaSeq:close", id)).toEqual({ ok: true, data: undefined });
    expect((await call("alsaSeq:write", id, b)).error?.code).toBe("not-found");
  });

  it("refuses other models, anything but a GP-200 frame, and other windows", async () => {
    expect((await call("alsaSeq:openOutput", "gp5")).error?.code).toBe("invalid");
    expect((await call("alsaSeq:openOutput", "gp200lt")).error?.code).toBe("not-found");
    const { data } = await call("alsaSeq:openOutput", "gp200");
    const id = (data as { id: number }).id;
    const bootloader = await call("alsaSeq:write", id, Uint8Array.from([0xf0, 0x7e, 0x48, 0x01, 0xf7]));
    expect(bootloader.error).toEqual({ code: "invalid", message: expect.stringMatching(/not a GP-200 SysEx/) });
    expect((await call("alsaSeq:write", id, Uint8Array.from([0xb0, 48, 127]))).error?.code).toBe("invalid");
    expect(await readFile(alsa.seq)).toHaveLength(0);
    const other = await ipc.handlers.get("alsaSeq:write")!({ sender: {}, senderFrame: {} }, id, frame(1));
    expect((other as { error: { code: string } }).error.code).toBe("unauthorized");
  });
});
