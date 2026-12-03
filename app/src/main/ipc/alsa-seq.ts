// The GP-200's sequencer output on Linux (experimental, see shared/host/alsa-seq.ts). Main finds the pedal's sequencer
// port itself from its USB id and sends only frames gp200SysexRefusal allows, each as one SysEx event written to
// /dev/snd/seq. Opening /dev/snd/seq makes this process a sequencer client of its own; no ioctl is needed to send a
// direct event to a port that takes writes, so plain file writes do. Unlike the raw device (/dev/snd/midiC*D*), which
// the sequencer holds while Web MIDI is connected (EBUSY), this works alongside Web MIDI.
import { constants } from "node:fs";
import { open, readFile, readdir, type FileHandle } from "node:fs/promises";
import { join } from "node:path";
import type { BrowserWindow } from "electron";
import { VALETON_VID, isDeviceKey, profileFor } from "@shared/devices";
import { gp200SysexRefusal, parseAlsaUsbId, seqPortOfCard, seqSysexEvent, type AlsaSeqOutput } from "@shared/host/alsa-seq";
import { HostError } from "@shared/ipc";
import { handle } from "./handle";

const WRITE_TIMEOUT_MS = 1000;
const RETRY_MS = 2;
const ALSA = { proc: "/proc/asound", seq: "/dev/snd/seq" };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sequencer port of the first ALSA card whose USB id is one of `productIds` (Valeton's vendor id), or null. */
export async function findSeqPort(productIds: readonly number[], proc = ALSA.proc): Promise<{ client: number; port: number } | null> {
  const cards = (await readdir(proc).catch(() => [] as string[]))
    .map((n) => /^card(\d+)$/.exec(n))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
  const clients = await readFile(join(proc, "seq", "clients"), "utf8").catch(() => "");
  for (const card of cards) {
    const id = parseAlsaUsbId(await readFile(join(proc, `card${card}`, "usbid"), "utf8").catch(() => null));
    if (!id || id.vendorId !== VALETON_VID || !productIds.includes(id.productId)) continue;
    const port = seqPortOfCard(card, clients);
    if (port) return port;
  }
  return null;
}

/**
 * Write one sequencer event with `write`. EAGAIN (the client's event pool is full) is retried until `timeoutMs`. The
 * sequencer takes an event whole or not at all, so a short count is an error.
 */
export async function writeEvent(
  write: (bytes: Uint8Array) => Promise<number>,
  event: Uint8Array,
  { timeoutMs = WRITE_TIMEOUT_MS, retryMs = RETRY_MS, now = Date.now } = {},
): Promise<void> {
  const deadline = now() + timeoutMs;
  for (;;) {
    try {
      const n = await write(event);
      if (n !== event.length) throw new HostError("io", `the sequencer took ${n} of ${event.length} bytes`);
      return;
    } catch (e) {
      if (e instanceof HostError) throw e;
      if ((e as NodeJS.ErrnoException).code !== "EAGAIN") throw new HostError("io", (e as Error).message);
      if (now() >= deadline) throw new HostError("io", `the sequencer stayed full for ${timeoutMs} ms`);
      await sleep(retryMs);
    }
  }
}

interface Output {
  file: FileHandle;
  dest: { client: number; port: number };
  /** Writes in the order the renderer sent them (each IPC call is handled on its own). */
  queue: Promise<void>;
}

/** `alsa`: where ALSA's card list and sequencer device are (tests point them at a temporary folder). */
export function registerAlsaSeqIpc(getWindow: () => BrowserWindow | null, alsa = ALSA): { dispose(): void } {
  const outputs = new Map<number, Output>();
  let nextId = 1;
  /** The window whose reload or close closes every output (the renderer that opened them is gone). */
  let watched: Electron.WebContents | null = null;
  const authorized = (sender: Electron.WebContents, frame: Electron.WebFrameMain | null) => {
    const window = getWindow();
    if (!window || sender !== window.webContents || frame !== window.webContents.mainFrame)
      throw new HostError("unauthorized", "The sequencer output is only available in the main window.");
  };
  const closeAll = () => {
    for (const out of outputs.values()) void out.file.close().catch(() => {});
    outputs.clear();
  };

  handle("alsaSeq:openOutput", async (event, device: unknown): Promise<AlsaSeqOutput> => {
    authorized(event.sender, event.senderFrame);
    if (process.platform !== "linux") throw new HostError("unsupported", "The sequencer output is available on Linux only.");
    if (!isDeviceKey(device) || profileFor(device).family !== "gp200") throw new HostError("invalid", "The sequencer output is for the GP-200 family only.");
    const dest = await findSeqPort(profileFor(device).usbPids, alsa.proc);
    if (!dest) throw new HostError("not-found", `No ALSA sequencer port of a ${profileFor(device).name} on USB (/proc/asound/seq/clients).`);
    let file: FileHandle;
    try {
      file = await open(alsa.seq, constants.O_WRONLY | constants.O_NONBLOCK);
    } catch (e) {
      throw new HostError("io", `Couldn't open ${alsa.seq}: ${(e as Error).message}`);
    }
    const id = nextId++;
    outputs.set(id, { file, dest, queue: Promise.resolve() });
    if (watched !== event.sender) {
      watched = event.sender;
      event.sender.on("destroyed", closeAll);
      event.sender.on("did-start-navigation", (details) => {
        if (details.isMainFrame && !details.isSameDocument) closeAll();
      });
    }
    return { id, port: `${dest.client}:${dest.port}` };
  });

  handle("alsaSeq:write", (event, id: unknown, bytes: unknown) => {
    authorized(event.sender, event.senderFrame);
    const out = typeof id === "number" ? outputs.get(id) : undefined;
    if (!out) throw new HostError("not-found", "This sequencer output is closed.");
    const why = gp200SysexRefusal(bytes);
    if (why) throw new HostError("invalid", `Refusing to send ${why}`);
    const ev = seqSysexEvent(out.dest, bytes as Uint8Array);
    const run = out.queue.then(() => writeEvent(async (b) => (await out.file.write(b, 0, b.length, null)).bytesWritten, ev));
    out.queue = run.catch(() => {});
    return run;
  });

  handle("alsaSeq:close", async (event, id: unknown) => {
    authorized(event.sender, event.senderFrame);
    const out = typeof id === "number" ? outputs.get(id) : undefined;
    if (!out) return;
    outputs.delete(id as number);
    await out.queue;
    await out.file.close().catch(() => {});
  });

  return { dispose: closeAll };
}
