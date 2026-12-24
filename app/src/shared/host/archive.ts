import { isDeviceKey, profileFor, type DeviceKey } from "../devices";

export type ArchiveKind = "snaptone" | "ir";

export interface ArchiveSource {
  kind: "tone3000" | "file" | "capture";
  label: string;
  toneId?: number;
}

export interface ArchiveUpload {
  device: DeviceKey;
  kind: ArchiveKind;
  slot: number;
  name: string;
  source: ArchiveSource | null;
  bytes: Uint8Array;
}

export interface ArchiveEntry extends Omit<ArchiveUpload, "bytes"> {
  id: string;
  sha256: string;
  size: number;
  uploadedAt: string;
}

export interface ArchiveRename {
  device: DeviceKey;
  kind: ArchiveKind;
  slot: number;
  from: string;
  to: string;
}

export interface ArchiveApi {
  recordUpload(upload: ArchiveUpload): Promise<ArchiveEntry>;
  renameSlot(rename: ArchiveRename): Promise<void>;
  listUploads(): Promise<ArchiveEntry[]>;
}

export const ARCHIVE_MAX_BYTES = 1024 * 1024;
const MAX_NAME = 64;
const MAX_LABEL = 200;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

function isSlotOf(device: unknown, kind: unknown, slot: unknown): boolean {
  if (typeof device !== "string" || !isDeviceKey(device) || (kind !== "snaptone" && kind !== "ir")) return false;
  const { snapTone, userIr } = profileFor(device);
  return Number.isInteger(slot) && (slot as number) >= 0 && (slot as number) < (kind === "snaptone" ? snapTone : userIr).slots;
}

function parseSource(v: unknown): ArchiveSource | null {
  if (!isObject(v) || (v.kind !== "tone3000" && v.kind !== "file" && v.kind !== "capture") || typeof v.label !== "string") return null;
  return { kind: v.kind, label: v.label.slice(0, MAX_LABEL), ...(Number.isSafeInteger(v.toneId) ? { toneId: v.toneId as number } : {}) };
}

export function parseArchiveUpload(v: unknown): ArchiveUpload | null {
  if (!isObject(v) || !isSlotOf(v.device, v.kind, v.slot) || !isText(v.name, MAX_NAME)) return null;
  if (!(v.bytes instanceof Uint8Array) || v.bytes.byteLength === 0 || v.bytes.byteLength > ARCHIVE_MAX_BYTES) return null;
  return { device: v.device as DeviceKey, kind: v.kind as ArchiveKind, slot: v.slot as number, name: v.name, source: parseSource(v.source), bytes: v.bytes };
}

export function parseArchiveRename(v: unknown): ArchiveRename | null {
  if (!isObject(v) || !isSlotOf(v.device, v.kind, v.slot) || !isText(v.from, MAX_NAME) || !isText(v.to, MAX_NAME)) return null;
  return { device: v.device as DeviceKey, kind: v.kind as ArchiveKind, slot: v.slot as number, from: v.from, to: v.to };
}

export function parseArchiveEntry(v: unknown): ArchiveEntry | null {
  if (!isObject(v) || !isSlotOf(v.device, v.kind, v.slot) || !isText(v.name, MAX_NAME)) return null;
  if (typeof v.id !== "string" || !/^[\w-]+$/.test(v.id) || typeof v.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(v.sha256)) return null;
  if (!Number.isSafeInteger(v.size) || typeof v.uploadedAt !== "string" || Number.isNaN(Date.parse(v.uploadedAt))) return null;
  return {
    id: v.id,
    device: v.device as DeviceKey,
    kind: v.kind as ArchiveKind,
    slot: v.slot as number,
    name: v.name,
    source: parseSource(v.source),
    sha256: v.sha256,
    size: v.size as number,
    uploadedAt: v.uploadedAt,
  };
}

export function archiveEntry(upload: ArchiveUpload, sha256: string, now: Date, nonce: string): ArchiveEntry {
  const { bytes, ...rest } = upload;
  const uploadedAt = now.toISOString();
  const id = `${uploadedAt.replace(/[:.]/g, "-")}-${upload.device}-${upload.kind}-${upload.slot}-${nonce}`;
  return { ...rest, id, sha256, size: bytes.byteLength, uploadedAt };
}

export function latestInSlot(entries: readonly ArchiveEntry[], device: DeviceKey | null, kind: ArchiveKind, slot: number): ArchiveEntry | null {
  return entries
    .filter((e) => e.device === device && e.kind === kind && e.slot === slot)
    .reduce<ArchiveEntry | null>((a, b) => (a && Date.parse(a.uploadedAt) > Date.parse(b.uploadedAt) ? a : b), null);
}

export function renamedEntry(entries: readonly ArchiveEntry[], rename: ArchiveRename): ArchiveEntry | null {
  const latest = latestInSlot(entries, rename.device, rename.kind, rename.slot);
  return latest && latest.name === rename.from ? { ...latest, name: rename.to } : null;
}
