/**
 * Fayl yuklash (multer): xotiraga o'qiladi, tekshiriladi, keyin kerakli joyga yoziladi.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import multer from 'multer';

import { env } from '#src/config/env.js';

import { badRequest } from './httpError.js';

export const UPLOAD_ROOT = path.resolve(env.uploadDir);

/** Bitta `file` maydoni; limit — baytlarda. Xato bo'lsa prod kabi 400 file_invalid */
export function singleFile(maxBytes) {
  const handler = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes },
  }).single('file');
  return (req, res, next) =>
    handler(req, res, (error) => {
      if (error) return next(badRequest('file_invalid'));
      if (!req.file) return next(badRequest('file_required'));
      return next();
    });
}

/** Faylni `uploads/<folder>/` ga yozadi; nisbiy yo'lni qaytaradi */
export async function saveUpload(folder, file, extension) {
  const dir = path.join(UPLOAD_ROOT, folder);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}${extension}`;
  await writeFile(path.join(dir, name), file.buffer);
  return path.posix.join(folder, name);
}

export const uploadPath = (relative) => path.join(UPLOAD_ROOT, relative);
