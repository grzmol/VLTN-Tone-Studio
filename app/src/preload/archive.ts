import type { ArchiveApi } from "@shared/host/archive";
import { invoke } from "./invoke";

export const archiveApi: ArchiveApi = {
  recordUpload: (upload) => invoke("archive:record", upload),
  renameSlot: (rename) => invoke("archive:rename", rename),
  listUploads: () => invoke("archive:list"),
};
