// Linux only, experimental: send a GP-200 family pedal's SysEx frames through the ALSA sequencer as one event each,
// instead of through Web MIDI. Since Linux 6.12 (seen on 6.12, 6.18 and 7.3; at times on 6.6) Chromium's Web MIDI
// reaches the pedal with a frame cut into several USB packets, and the pedal ignores such a message. One sequencer event
// per frame (as Firefox's Web MIDI sends) reaches it in one USB packet: tested on a GP-200 on 6.18 with Tone Studio
// connected. Replies still arrive through Web MIDI. Owners: Gp200Driver (state/driver/alsa-seq-output.ts) and
// main/ipc/alsa-seq.ts.
import type { DeviceKey } from "../devices";

/** An open output. `port` is the pedal's sequencer address ("28:0"), for the session log. */
export interface AlsaSeqOutput {
  id: number;
  port: string;
}

export interface AlsaSeqHostApi {
  /** Open the sequencer output to the `device` on USB (GP-200 family only). Main finds the pedal's port from its USB id. */
  openOutput(device: DeviceKey): Promise<AlsaSeqOutput>;
  /** Send one whole GP-200 SysEx frame as one sequencer event. */
  write(id: number, bytes: Uint8Array): Promise<void>;
  close(id: number): Promise<void>;
}

/** Longest frame taken: a host frame of 183 decoded bytes is 380 bytes on the wire. */
export const ALSA_SEQ_MAX_MESSAGE = 512;

/** SysEx header of the GP-200 family (gp200/lib/protocol.mjs SYSEX_ID): F0, manufacturer 21 25 7E, "GP-2". */
const GP200_SYSEX_HEAD = [0xf0, 0x21, 0x25, 0x7e, 0x47, 0x50, 0x2d, 0x32];

/** True for bytes that start like a GP-200 family SysEx frame (the renderer sends everything else through Web MIDI). */
export const isGp200Sysex = (bytes: ArrayLike<number>) => GP200_SYSEX_HEAD.every((b, i) => bytes[i] === b);

/**
 * Why `bytes` may not go to the pedal, or null when it may: one whole GP-200 SysEx frame (the family's header, no
 * status byte inside, F7 last, at most ALSA_SEQ_MAX_MESSAGE bytes). Anything else, such as another maker's SysEx, the
 * bootloader's F0 7E 48 frames or two frames in one write, is refused. The GP-200 session's own guard (dangerOf) has
 * already run on every frame; this is the main process's check of what the renderer hands it.
 */
export function gp200SysexRefusal(bytes: unknown): string | null {
  if (!(bytes instanceof Uint8Array)) return "not a byte array";
  if (bytes.length > ALSA_SEQ_MAX_MESSAGE) return `message of ${bytes.length} bytes (at most ${ALSA_SEQ_MAX_MESSAGE})`;
  if (bytes.length < GP200_SYSEX_HEAD.length + 1 || !isGp200Sysex(bytes)) return "a message that is not a GP-200 SysEx frame";
  if (bytes[bytes.length - 1] !== 0xf7) return "SysEx without its F7 end";
  for (let i = 1; i < bytes.length - 1; i++) if (bytes[i] >= 0x80) return `status byte 0x${bytes[i].toString(16)} inside a SysEx`;
  return null;
}

/** "84ef:002a" (/proc/asound/cardN/usbid) → { vendorId, productId }, or null. */
export function parseAlsaUsbId(text: string | null): { vendorId: number; productId: number } | null {
  const m = /^([0-9a-f]{4}):([0-9a-f]{4})$/i.exec(text?.trim() ?? "");
  return m ? { vendorId: parseInt(m[1], 16), productId: parseInt(m[2], 16) } : null;
}

/**
 * The sequencer client of ALSA card `card`: the kernel numbers card clients 16 + 4 × card (SNDRV_SEQ_GLOBAL_CLIENTS,
 * SNDRV_SEQ_CLIENTS_PER_CARD), and snd-seq-midi takes the card's first one. Its lowest port, read from
 * /proc/asound/seq/clients, is the first MIDI port. Null when that client isn't listed as a kernel client with a port.
 */
export function seqPortOfCard(card: number, clientsText: string): { client: number; port: number } | null {
  const client = 16 + 4 * card;
  const block = clientsText.split(/\n(?=Client\s+\d+\s*:)/).find((b) => new RegExp(`^Client\\s+${client}\\s*:`).test(b.trim()));
  if (!block || !/\[Kernel/.test(block.split("\n")[0])) return null;
  const ports = [...block.matchAll(/^\s+Port\s+(\d+)\s*:/gm)].map((m) => Number(m[1]));
  return ports.length ? { client, port: Math.min(...ports) } : null;
}

/** Size of struct snd_seq_event (include/uapi/sound/asequencer.h), the same on 32- and 64-bit Linux. */
export const SEQ_EVENT_BYTES = 28;

/**
 * One SysEx sequencer event as write() to /dev/snd/seq takes it: struct snd_seq_event, then the SysEx bytes.
 * type SNDRV_SEQ_EVENT_SYSEX (130), flags SNDRV_SEQ_EVENT_LENGTH_VARIABLE (4), queue SNDRV_SEQ_QUEUE_DIRECT (253),
 * time 0, source 0:0 (the kernel fills in the client), dest client:port, data.ext = { len, ptr } (ptr is ignored).
 */
export function seqSysexEvent(dest: { client: number; port: number }, sysex: Uint8Array): Uint8Array {
  const ev = new Uint8Array(SEQ_EVENT_BYTES + sysex.length);
  ev[0] = 130;
  ev[1] = 4;
  ev[3] = 253;
  ev[14] = dest.client;
  ev[15] = dest.port;
  new DataView(ev.buffer).setUint32(16, sysex.length, true);
  ev.set(sysex, SEQ_EVENT_BYTES);
  return ev;
}
