import { Router, Request, Response } from 'express';
import path from 'path';
import { z } from 'zod';
import { authenticate } from '../../middlewares/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { ApiError } from '../../utils/ApiError';
import {
  buildKey,
  fileExists,
  resolveKeyPath,
  verifyFileToken,
} from '../../utils/storage';

const router = Router();

const MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

router.get(
  '/files/*',
  asyncHandler(async (req: Request, res: Response) => {
    const raw = (req.params as Record<string, string>)[0] ?? '';
    const key = decodeURIComponent(raw);
    const token = String(req.query.token ?? '');
    const verifiedKey = verifyFileToken(token);
    if (!verifiedKey || verifiedKey !== key) throw ApiError.forbidden('INVALID_FILE_TOKEN', 'Invalid or expired file link');
    if (!fileExists(key)) throw ApiError.notFound('FILE_NOT_FOUND');
    const fullPath = resolveKeyPath(key);
    const mime = MIME[path.extname(fullPath).toLowerCase()] ?? 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `inline; filename="${path.basename(fullPath)}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(fullPath);
  }),
);

router.post(
  '/uploads/presign',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const { filename, folder } = z
      .object({ filename: z.string().min(1), folder: z.enum(['resumes', 'documents', 'images']).default('documents') })
      .parse(req.body);
    const key = buildKey(folder, filename);
    res.json({ success: true, data: { key, uploadUrl: `/api/v1/public/uploads/direct?key=${encodeURIComponent(key)}`, maxBytes: 5 * 1024 * 1024 } });
  }),
);

export default router;
