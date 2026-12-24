import { createHash, randomBytes } from "node:crypto";
import { mkdir, open, readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  archiveEntry,
  parseArchiveEntry,
  renamedEntry,
  type ArchiveApi,
  type ArchiveEntry,
  type ArchiveRename,
  type ArchiveUpload,
} from "@shared/host/archive";
import { renameRetry, rmRetry, serial, syncPath, writeJsonAtomic } from "./fs-atomic";

const sha256Of = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export class ArchiveStore implements ArchiveApi {
  readonly #files: string;
  readonly #uploads: string;

  constructor(readonly root: string) {
    this.#files = join(root, "files");
    this.#uploads = join(root, "uploads");
  }

  recordUpload(upload: ArchiveUpload, now = new Date()): Promise<ArchiveEntry> {
    return serial(this.root, async () => {
      const sha256 = sha256Of(upload.bytes);
      await this.#keep(sha256, upload.bytes);
      const entry = archiveEntry(upload, sha256, now, randomBytes(4).toString("hex"));
      await this.#write(entry);
      return entry;
    });
  }

  renameSlot(rename: ArchiveRename): Promise<void> {
    return serial(this.root, async () => {
      const entry = renamedEntry(await this.list(), rename);
      if (entry) await this.#write(entry);
    });
  }

  async list(): Promise<ArchiveEntry[]> {
    const names = (await readdir(this.#uploads).catch(() => [] as string[])).filter((n) => n.endsWith(".json"));
    const entries = await Promise.all(
      names.map(async (name) => {
        const entry = await readFile(join(this.#uploads, name), "utf8").then((text) => parseArchiveEntry(JSON.parse(text)), () => null).catch(() => null);
        return entry && `${entry.id}.json` === name ? entry : null;
      }),
    );
    return entries.filter((e) => e !== null).sort((a, b) => Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt));
  }

  async listUploads(): Promise<ArchiveEntry[]> {
    const entries = await this.list();
    const kept = await Promise.all(entries.map((e) => stat(join(this.#files, `${e.sha256}.bin`)).then((s) => s.isFile() && s.size === e.size, () => false)));
    return entries.filter((_, i) => kept[i]);
  }

  async read(sha256: string): Promise<Uint8Array | null> {
    if (!/^[0-9a-f]{64}$/.test(sha256)) return null;
    const bytes = await readFile(join(this.#files, `${sha256}.bin`)).catch(() => null);
    return bytes && sha256Of(bytes) === sha256 ? new Uint8Array(bytes) : null;
  }

  #write(entry: ArchiveEntry): Promise<void> {
    return writeJsonAtomic(join(this.#uploads, `${entry.id}.json`), entry);
  }

  async #keep(sha256: string, bytes: Uint8Array): Promise<void> {
    if (await this.read(sha256)) return;
    await mkdir(this.#files, { recursive: true });
    const target = join(this.#files, `${sha256}.bin`);
    const temp = `${target}.${randomBytes(6).toString("hex")}.tmp`;
    try {
      const handle = await open(temp, "w");
      try {
        await handle.writeFile(bytes);
        await handle.sync();
      } finally {
        await handle.close();
      }
      await renameRetry(temp, target);
      await syncPath(this.#files);
    } catch (e) {
      await rmRetry(temp, { force: true }).catch(() => {});
      throw e;
    }
  }
}
