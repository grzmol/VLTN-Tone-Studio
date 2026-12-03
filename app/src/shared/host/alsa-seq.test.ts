import { describe, expect, it } from "vitest";
import { ALSA_SEQ_MAX_MESSAGE, gp200SysexRefusal, isGp200Sysex, parseAlsaUsbId, seqPortOfCard, seqSysexEvent } from "./alsa-seq";

const HEAD = [0xf0, 0x21, 0x25, 0x7e, 0x47, 0x50, 0x2d, 0x32];
const frame = (...body: number[]) => Uint8Array.from([...HEAD, ...body, 0xf7]);

/** /proc/asound/seq/clients as Linux 6.18 printed it with Tone Studio connected (shortened). */
const CLIENTS = `Client info
  cur  clients : 9

Client   0 : "System" [Kernel Legacy]
  Port   0 : "Timer" (Rwe-) [In/Out]
  Port   1 : "Announce" (R-e-) [In]
Client  20 : "FLOW 8" [Kernel Legacy]
  Port   0 : "FLOW 8 MIDI 1" (RWeX) [In/Out]
Client  28 : "GP-200" [Kernel Legacy]
  Port   0 : "GP-200 MIDI 1" (RWeX) [In/Out]
    Connecting To: 128:0
    Connected From: 129:3
Client 128 : "Chrome (input)" [User Legacy]
  Port   0 : "port-0" (-w--) [Out]
`;

describe("gp200SysexRefusal", () => {
  it("takes one whole GP-200 SysEx frame", () => {
    // The identity query the session sends first (gp200/tests/vectors.mjs core_identity_query)
    expect(gp200SysexRefusal(frame(0x11, 0x04, 0, 0, 0, 0, 0x01, 0x02, 0, 0, 0, 0, 0))).toBeNull();
    expect(isGp200Sysex(frame(0x12))).toBe(true);
    expect(isGp200Sysex([0xb0, 48, 127])).toBe(false);
  });

  it("refuses other SysEx, the bootloader's frames, channel messages and combined or malformed frames", () => {
    expect(gp200SysexRefusal(Uint8Array.from([0xf0, 0x7e, 0x48, 0x01, 0xf7]))).toMatch(/not a GP-200 SysEx/);
    expect(gp200SysexRefusal(Uint8Array.from([0xb0, 48, 127]))).toMatch(/not a GP-200 SysEx/);
    expect(gp200SysexRefusal(Uint8Array.from([...HEAD, 0x12, 0x00]))).toMatch(/F7/);
    expect(gp200SysexRefusal(Uint8Array.from([...HEAD, 0x12, 0xf7, ...HEAD, 0xf7]))).toMatch(/status byte 0xf7 inside/);
    expect(gp200SysexRefusal(new Uint8Array(0))).toMatch(/not a GP-200 SysEx/);
    expect(gp200SysexRefusal(frame(...new Array(ALSA_SEQ_MAX_MESSAGE).fill(0)))).toMatch(/at most/);
    expect(gp200SysexRefusal([...frame(0x12)])).toMatch(/byte array/);
  });
});

describe("finding the pedal's sequencer port", () => {
  it("reads the USB id ALSA reports for a card", () => {
    expect(parseAlsaUsbId("84ef:002a\n")).toEqual({ vendorId: 0x84ef, productId: 0x002a });
    expect(parseAlsaUsbId("")).toBeNull();
    expect(parseAlsaUsbId(null)).toBeNull();
  });

  it("maps card 3 to kernel client 28 and its first port; a user client or a missing one is no match", () => {
    expect(seqPortOfCard(3, CLIENTS)).toEqual({ client: 28, port: 0 });
    expect(seqPortOfCard(1, CLIENTS)).toEqual({ client: 20, port: 0 });
    expect(seqPortOfCard(2, CLIENTS)).toBeNull();
    expect(seqPortOfCard(28, CLIENTS)).toBeNull(); // client 128 is Chrome's, not a card's
  });
});

describe("seqSysexEvent", () => {
  it("lays out struct snd_seq_event for one direct SysEx event, the SysEx bytes after it", () => {
    const sysex = frame(0x12, 0x01);
    const ev = seqSysexEvent({ client: 28, port: 0 }, sysex);
    expect(ev.length).toBe(28 + sysex.length);
    expect([...ev.subarray(0, 4)]).toEqual([130, 4, 0, 253]); // SYSEX, LENGTH_VARIABLE, tag, QUEUE_DIRECT
    expect([...ev.subarray(4, 14)]).toEqual(new Array(10).fill(0)); // time, source (the kernel fills in the client)
    expect([...ev.subarray(14, 16)]).toEqual([28, 0]); // dest
    expect([...ev.subarray(16, 20)]).toEqual([sysex.length, 0, 0, 0]); // data.ext.len, little-endian
    expect([...ev.subarray(20, 28)]).toEqual(new Array(8).fill(0)); // data.ext.ptr, ignored by write()
    expect([...ev.subarray(28)]).toEqual([...sysex]);
  });
});
