import type { AlsaSeqHostApi, AlsaSeqOutput } from "@shared/host/alsa-seq";
import { invoke } from "./invoke";

export const alsaSeqApi: AlsaSeqHostApi = {
  openOutput: (device) => invoke<AlsaSeqOutput>("alsaSeq:openOutput", device),
  write: (id, bytes) => invoke<void>("alsaSeq:write", id, bytes),
  close: (id) => invoke<void>("alsaSeq:close", id),
};
