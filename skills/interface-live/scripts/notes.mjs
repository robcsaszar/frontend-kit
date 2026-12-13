import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { statePaths } from './project.mjs';
import { SESSION_ID } from './validate.mjs';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const NOTES_DIR = '.interface/live/notes';
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const UPLOAD_PREFIX = 'upload-';
const STALE_UPLOAD_MS = 10 * 60 * 1000;

export function notesDir(project) {
  return join(statePaths(project).dir, 'notes');
}

export function checkPng(key, bytes) {
  if (typeof key !== 'string' || !SESSION_ID.test(key)) return { status: 400, error: 'invalid_upload_id', message: 'upload must be 8 lowercase hex characters' };
  if (!Buffer.isBuffer(bytes) || bytes.length <= PNG_SIGNATURE.length) return { status: 400, error: 'image_empty', message: 'the image body is empty' };
  if (bytes.length > MAX_IMAGE_BYTES) return { status: 413, error: 'image_too_large', message: `the image is larger than ${MAX_IMAGE_BYTES} bytes` };
  if (!bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return { status: 400, error: 'image_not_png', message: 'the body does not start with the PNG signature' };
  return null;
}

export function saveUpload(project, key, bytes) {
  const refused = checkPng(key, bytes);
  if (refused) return refused;
  const dir = notesDir(project);
  mkdirSync(dir, { recursive: true });
  dropStaleUploads(dir);
  writeFileSync(join(dir, `${UPLOAD_PREFIX}${key}.png`), bytes);
  return { ok: true, upload: key, bytes: bytes.length };
}

export function claimUpload(project, key, id) {
  if (!key || !SESSION_ID.test(key) || !SESSION_ID.test(id)) return null;
  const from = join(notesDir(project), `${UPLOAD_PREFIX}${key}.png`);
  if (!existsSync(from)) return null;
  renameSync(from, join(notesDir(project), `${id}.png`));
  return `${NOTES_DIR}/${id}.png`;
}

export function dropUpload(project, key) {
  if (key && SESSION_ID.test(key)) rmSync(join(notesDir(project), `${UPLOAD_PREFIX}${key}.png`), { force: true });
}

function dropStaleUploads(dir) {
  for (const name of readdirSync(dir)) {
    if (!name.startsWith(UPLOAD_PREFIX)) continue;
    const path = join(dir, name);
    if (Date.now() - statSync(path).mtimeMs > STALE_UPLOAD_MS) rmSync(path, { force: true });
  }
}

export function removeNotes(project) {
  const dir = notesDir(project);
  if (!existsSync(dir)) return 0;
  const count = readdirSync(dir).length;
  rmSync(dir, { recursive: true, force: true });
  return count;
}
