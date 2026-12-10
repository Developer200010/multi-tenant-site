// Shrinks an image in the browser before upload so each request stays well under
// Vercel's 4.5 MB body limit. Large photos become max 2000px JPEGs (~0.3–1 MB).
const MAX_SIDE = 2000;
const QUALITY = 0.85;
const SKIP_BELOW = 1024 * 1024; // already small enough: upload as-is

export async function compressImage(file) {
  if (file.size <= SKIP_BELOW) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const type = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, '') + (type === 'image/webp' ? '.webp' : '.jpg');
    return new File([blob], name, { type, lastModified: file.lastModified });
  } catch {
    return file; // browser couldn't decode it; let the server validate
  }
}
