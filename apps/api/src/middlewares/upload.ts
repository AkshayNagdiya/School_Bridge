import multer from 'multer';
import { ApiError } from '../utils/ApiError';

const allowed = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowed.has(file.mimetype)) {
      return cb(ApiError.badRequest('INVALID_FILE_TYPE', 'File type not allowed'));
    }
    cb(null, true);
  },
});
