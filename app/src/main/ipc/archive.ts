import { app } from "electron";
import { join } from "node:path";
import { parseArchiveRename, parseArchiveUpload } from "@shared/host/archive";
import { HostError } from "@shared/ipc";
import { ArchiveStore } from "./archive-store";
import { handle } from "./handle";

export function registerArchiveIpc(): void {
  const store = new ArchiveStore(join(app.getPath("userData"), "pedal-archive"));

  handle("archive:record", (_e, raw: unknown) => {
    const upload = parseArchiveUpload(raw);
    if (!upload) throw new HostError("invalid", "This upload can't be kept: its details are not valid.");
    return store.recordUpload(upload);
  });

  handle("archive:rename", (_e, raw: unknown) => {
    const rename = parseArchiveRename(raw);
    if (!rename) throw new HostError("invalid", "This slot name can't be kept: its details are not valid.");
    return store.renameSlot(rename);
  });

  handle("archive:list", () => store.listUploads());
}
