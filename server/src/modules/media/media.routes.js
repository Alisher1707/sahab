/**
 * Rasm yuklash (prod `POST /media/upload/`): fayl `uploads/images/` ga yoziladi va ochiq URL
 * qaytadi — `{ data: { url } }`. Talaba rasmi shu URL bilan saqlanadi (`students.photo`).
 */
import { Router } from 'express';

import { requireAuth } from '#src/middleware/auth.js';
import { badRequest } from '#src/utils/httpError.js';
import { saveUpload, singleFile, uploadPath } from '#src/utils/upload.js';

export const mediaRouter = Router();
mediaRouter.use(requireAuth);

/** Ochiq papka: `/media/images/...` */
export const IMAGES_FOLDER = 'images';
export const IMAGES_DIR = uploadPath(IMAGES_FOLDER);

const IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
};
const MAX_BYTES = 5 * 1024 * 1024;

mediaRouter.post('/upload/', singleFile(MAX_BYTES), async (req, res) => {
  const extension = IMAGE_TYPES[req.file.mimetype];
  if (!extension) throw badRequest('file_invalid');
  const relative = await saveUpload(IMAGES_FOLDER, req.file, extension);
  res.status(201).json({ data: { url: `/media/${relative}` } });
});

/** Saqlanadigan rasm manzili: faqat shu tizimga yuklangan rasm (yoki to'liq https manzil) */
export const isImageUrl = (value) =>
  /^\/media\/images\/[\w-]+\.(jpg|png|gif|webp)$/.test(value) || /^https:\/\/\S+$/.test(value);
