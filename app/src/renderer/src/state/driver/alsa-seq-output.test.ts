import { describe, expect, it, vi } from "vitest";
import type { Gp200Transport } from "@/gp200/lib/session.mjs";
import type { AlsaSeqHostApi } from "@shared/host/alsa-seq";
import { withAlsaSeqOutput } from "./alsa-seq-output";

const HEAD = [0xf0, 0x21, 0x25, 0x7e, 0x47, 0x50, 0x2d, 0x32];

function webMidi(name = "GP-200 MIDI 1") {
  const sent: number[][] = [];
  let listener: ((b: Uint8Array) => void) | null = null;
  const transport: Gp200Transport = {
    name,
    send: (b) => void sent.push([...b]),
    onMessage: (cb) => void (listener = cb),
    close: vi.fn(),
  };
  return { transport, sent, receive: (b: number[]) => listener?.(Uint8Array.from(b)) };
}

function seqApi(overrides: Partial<AlsaSeqHostApi> = {}) {
  const writes: number[][] = [];
  const api: AlsaSeqHostApi = {
    openOutput: vi.fn(async () => ({ id: 7, port: "28:0" })),
    write: vi.fn(async (_id: number, b: Uint8Array) => void writes.push([...b])),
    close: vi.fn(async () => {}),
    ...overrides,
  };
  return { api, writes };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("withAlsaSeqOutput", () => {
  it("sends GP-200 SysEx through the sequencer, anything else through Web MIDI, and receives through Web MIDI", async () => {
    const web = webMidi();
    const { api, writes } = seqApi();
    const notes: string[] = [];
    const t = await withAlsaSeqOutput(web.transport, api, (n) => notes.push(n));
    expect(api.openOutput).toHaveBeenCalledWith("gp200");
    expect(t.name).toBe("GP-200 MIDI 1");
    t.send([...HEAD, 0x11, 0xf7]);
    t.send(Uint8Array.from([0xb0, 48, 127]));
    await flush();
    expect(writes).toEqual([[...HEAD, 0x11, 0xf7]]);
    expect(web.sent).toEqual([[0xb0, 48, 127]]);
    const got: number[][] = [];
    t.onMessage((b) => got.push([...b]));
    web.receive([...HEAD, 0x12, 0xf7]);
    expect(got).toEqual([[...HEAD, 0x12, 0xf7]]);
    expect(notes).toEqual(["Sending each SysEx to the pedal as one ALSA sequencer event (port 28:0, experimental); replies come through Web MIDI"]);
    await t.close();
    expect(api.close).toHaveBeenCalledWith(7);
    expect(web.transport.close).toHaveBeenCalled();
  });

  it("opens the model the port names: an LT gets the LT's port", async () => {
    const { api } = seqApi();
    await withAlsaSeqOutput(webMidi("GP-200LT MIDI 1").transport, api, () => {});
    expect(api.openOutput).toHaveBeenCalledWith("gp200lt");
  });

  it("stays on Web MIDI when the sequencer output can't be opened or the port names no GP-200", async () => {
    const notes: string[] = [];
    const web = webMidi();
    const missing = seqApi({ openOutput: vi.fn(async () => Promise.reject(new Error("No ALSA sequencer port of a GP-200 on USB"))) });
    expect(await withAlsaSeqOutput(web.transport, missing.api, (n) => notes.push(n))).toBe(web.transport);
    const custom = webMidi("My Interface");
    const unnamed = seqApi();
    expect(await withAlsaSeqOutput(custom.transport, unnamed.api, (n) => notes.push(n))).toBe(custom.transport);
    expect(unnamed.api.openOutput).not.toHaveBeenCalled();
    expect(notes).toEqual([
      "Sequencer output not used: No ALSA sequencer port of a GP-200 on USB. Sending through Web MIDI.",
      'Sequencer output not used: "My Interface" doesn\'t name a GP-200 model. Sending through Web MIDI.',
    ]);
  });

  it("notes the first failed write only", async () => {
    const notes: string[] = [];
    const { api } = seqApi({ write: vi.fn(async () => Promise.reject(new Error("No such device"))) });
    const t = await withAlsaSeqOutput(webMidi().transport, api, (n) => notes.push(n));
    t.send([...HEAD, 0x11, 0xf7]);
    t.send([...HEAD, 0x12, 0xf7]);
    await flush();
    expect(notes.slice(1)).toEqual(["Sequencer write failed: No such device"]);
  });
});
