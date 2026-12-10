import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';

// File storage abstraction.
// - CLOUDINARY_URL set (production / Vercel): images go to Cloudinary under "domia/<folder>".
// - Not set (local dev): images go to server/uploads and are served at /uploads.
// Callers only use saveFile / removeFile / removeFolder and never care which one is active.

export const UPLOAD_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
const PUBLIC_PREFIX = '/uploads';
const CLOUD_ROOT = 'domia';

export const useCloudinary = Boolean(process.env.CLOUDINARY_URL);
if (useCloudinary) cloudinary.config({ secure: true }); // reads CLOUDINARY_URL automatically

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const isLocalUrl = (url) => url?.startsWith(`${PUBLIC_PREFIX}/`);

// Uploads a buffer to Cloudinary and returns its https URL.
export function uploadBuffer(buffer, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `${CLOUD_ROOT}/${folder}`, resource_type: 'image' },
      (err, result) => (err ? reject(err) : resolve(result.secure_url)),
    );
    stream.end(buffer);
  });
}

// ".../image/upload/v1712345/domia/tenants/abc/photo.jpg" -> "domia/tenants/abc/photo"
function cloudinaryPublicId(url) {
  const match = url?.match(/\/image\/upload\/(?:v\d+\/)?(.+?)\.[a-z0-9]+$/i);
  return match ? decodeURIComponent(match[1]) : null;
}

// Saves a multer memory file and returns its public URL.
export async function saveFile(file, folder) {
  if (useCloudinary) return uploadBuffer(file.buffer, folder);

  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${EXT[file.mimetype] || 'bin'}`;
  await fs.writeFile(path.join(dir, name), file.buffer);
  return `${PUBLIC_PREFIX}/${folder}/${name}`;
}

// Deletes a file previously returned by saveFile. Ignores anything it doesn't recognise.
export async function removeFile(url) {
  if (isLocalUrl(url)) {
    const target = path.resolve(UPLOAD_ROOT, url.slice(PUBLIC_PREFIX.length + 1));
    if (!target.startsWith(UPLOAD_ROOT)) return;
    await fs.rm(target, { force: true });
    return;
  }
  const publicId = useCloudinary && cloudinaryPublicId(url);
  if (publicId?.startsWith(`${CLOUD_ROOT}/`)) await cloudinary.uploader.destroy(publicId);
}

// Copies a stored image into another folder and returns the new URL (null if it can't be copied).
// Used to seed a storefront's carousel from existing property photos without sharing files.
export async function copyFile(url, folder) {
  try {
    if (/^https?:\/\//i.test(url || '')) {
      if (!useCloudinary) return null;
      const result = await cloudinary.uploader.upload(url, { folder: `${CLOUD_ROOT}/${folder}`, resource_type: 'image' });
      return result.secure_url;
    }
    if (!isLocalUrl(url)) return null;
    const source = path.resolve(UPLOAD_ROOT, url.slice(PUBLIC_PREFIX.length + 1));
    if (!source.startsWith(UPLOAD_ROOT)) return null;
    if (useCloudinary) return uploadBuffer(await fs.readFile(source), folder);
    const dir = path.join(UPLOAD_ROOT, folder);
    await fs.mkdir(dir, { recursive: true });
    const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(source)}`;
    await fs.copyFile(source, path.join(dir, name));
    return `${PUBLIC_PREFIX}/${folder}/${name}`;
  } catch {
    return null;
  }
}

export async function removeFolder(folder) {
  if (useCloudinary) {
    const prefix = `${CLOUD_ROOT}/${folder}`;
    await cloudinary.api.delete_resources_by_prefix(prefix).catch(() => {});
    // Sub-folders must be removed before their parent; ignore "not found".
    const sub = await cloudinary.api.sub_folders(prefix).catch(() => ({ folders: [] }));
    for (const f of sub.folders || []) await cloudinary.api.delete_folder(f.path).catch(() => {});
    await cloudinary.api.delete_folder(prefix).catch(() => {});
  }
  // Also clean any old local files (dev, or data from before the switch).
  const target = path.resolve(UPLOAD_ROOT, folder);
  if (!target.startsWith(UPLOAD_ROOT) || target === UPLOAD_ROOT) return;
  await fs.rm(target, { recursive: true, force: true });
}
