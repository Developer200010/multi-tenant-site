import multer from 'multer';
import ApiError from '../utils/ApiError.js';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

// Images only, max 4 MB each (Vercel caps a request at 4.5 MB; the client shrinks photos first), max 10 per request. Kept in memory, then handed to utils/storage.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) cb(null, true);
    else cb(ApiError.badRequest('Only JPG, PNG or WebP images are allowed'));
  },
});

// Converts multer errors (file too large, too many files) into clean 400s.
export function handleUploadErrors(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 4 MB or smaller' : err.message;
    return next(ApiError.badRequest(msg));
  }
  next(err);
}
