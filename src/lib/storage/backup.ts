// The backup file: one JSON file the person keeps. A file being imported is
// only ever read as JSON data and checked; nothing in it is run.
import { z } from "zod";
import packageJson from "../../../package.json";
import { DATA_VERSION, dataShape, isOtherVersion, upgrade, type AppData } from "./schema";

export const BACKUP_FORMAT = "zakat-backup";
export const APP_VERSION: string = packageJson.version;
/** A full backup is a few kilobytes; this leaves plenty of room. */
export const MAX_BACKUP_BYTES = 1_000_000;

const backupSchema = z.strictObject({
  format: z.literal(BACKUP_FORMAT),
  appVersion: z.string().max(50),
  exportedAt: z.iso.datetime(),
  ...dataShape,
});

export type Backup = z.infer<typeof backupSchema>;

export const IMPORT_MESSAGES = {
  tooBig: "This file is too big to be a backup. Nothing was changed.",
  unreadable: "This file could not be read. Nothing was changed.",
  notJson: "This file is damaged or is not a backup file. Nothing was changed.",
  wrongShape: "This is not a Zakat backup file, or it is damaged. Nothing was changed.",
  otherVersion:
    "This backup was made by a different version of the app and cannot be read. Nothing was changed.",
} as const;

export function buildBackup(data: AppData, now: Date): string {
  const backup: Backup = {
    format: BACKUP_FORMAT,
    version: DATA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: now.toISOString(),
    draft: data.draft,
    lastResult: data.lastResult,
  };
  return JSON.stringify(backup, null, 2);
}

export const backupFileName = (today: string) => `zakat-backup-${today}.json`;

export type ImportResult = { ok: true; backup: Backup } | { ok: false; message: string };

export function parseBackup(text: string): ImportResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, message: IMPORT_MESSAGES.notJson };
  }
  if (isOtherVersion(value)) return { ok: false, message: IMPORT_MESSAGES.otherVersion };

  const parsed = backupSchema.safeParse(upgrade(value));
  return parsed.success
    ? { ok: true, backup: parsed.data }
    : { ok: false, message: IMPORT_MESSAGES.wrongShape };
}

/** The size is checked before the file is read. */
export async function readBackupFile(file: Pick<File, "size" | "text">): Promise<ImportResult> {
  if (file.size > MAX_BACKUP_BYTES) return { ok: false, message: IMPORT_MESSAGES.tooBig };
  try {
    return parseBackup(await file.text());
  } catch {
    return { ok: false, message: IMPORT_MESSAGES.unreadable };
  }
}
