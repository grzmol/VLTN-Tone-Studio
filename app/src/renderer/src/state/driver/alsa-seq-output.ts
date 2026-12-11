// Linux, GP-200 family, experimental (Settings › "GP-200: send each message in one piece"): the session's SysEx frames
// go to the pedal through the ALSA sequencer as one event each, so the frame reaches the pedal in one USB packet.
// Chromium's Web MIDI can cut a frame into several, which the pedal ignores. Replies keep arriving through Web MIDI.
// See shared/host/alsa-seq.ts.
import type { Gp200Transport } from "@/gp200/lib/session.mjs";
import { deviceForPortName, profileFor } from "@shared/devices";
import { isGp200Sysex, type AlsaSeqHostApi } from "@shared/host/alsa-seq";

/**
 * `transport` with its GP-200 SysEx frames sent through the sequencer to the pedal its port names. Anything else (a CC
 * or PC, which the GP-200 driver doesn't send) still goes through Web MIDI. When the sequencer output can't be opened,
 * `transport` comes back unchanged and `note` says why. A failed write is noted too; the session's read-back then finds
 * the write missing and repeats it.
 */
export async function withAlsaSeqOutput(transport: Gp200Transport, api: AlsaSeqHostApi, note: (text: string) => void): Promise<Gp200Transport> {
  const device = deviceForPortName(transport.name);
  if (!device || profileFor(device).family !== "gp200") {
    note(`Sequencer output not used: "${transport.name}" doesn't name a GP-200 model. Sending through Web MIDI.`);
    return transport;
  }
  let output;
  try {
    output = await api.openOutput(device);
  } catch (e) {
    note(`Sequencer output not used: ${(e as Error).message}. Sending through Web MIDI.`);
    return transport;
  }
  const { id, port } = output;
  note(`Sending each SysEx to the pedal as one ALSA sequencer event (port ${port}, experimental); replies come through Web MIDI`);
  let failed = false;
  return {
    name: transport.name,
    send: (bytes) => {
      if (!isGp200Sysex(bytes)) return transport.send(bytes);
      void api.write(id, Uint8Array.from(bytes)).catch((e: Error) => {
        // One note per connection: a pedal that went away fails every write until the port's disconnect arrives.
        if (!failed) note(`Sequencer write failed: ${e.message}`);
        failed = true;
      });
    },
    onMessage: (cb) => transport.onMessage(cb),
    close: async () => {
      await api.close(id).catch(() => {});
      await transport.close();
    },
  };
}
