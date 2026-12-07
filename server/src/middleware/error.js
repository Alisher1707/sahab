import { ZodError } from 'zod';

import { HttpError } from '#src/utils/httpError.js';
import { message } from '#src/utils/i18n.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ code: 'not_found', message: message(req.lang, 'not_found') });
}

/** Barcha xatolar `{ code, message, errors? }` ko'rinishida (prod kabi) */
// oxlint-disable-next-line no-unused-vars -- Express xato handler'i 4 argumentli bo'lishi shart
export function errorHandler(error, req, res, next) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      code: 'validation_error',
      message: message(req.lang, 'validation_error'),
      errors: Object.fromEntries(
        error.issues.map((issue) => [issue.path.join('.'), issue.message]),
      ),
    });
  }
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      code: error.code,
      message: error.message !== error.code ? error.message : message(req.lang, error.code),
      ...(error.details ? { errors: error.details } : {}),
      ...(error.data ? { data: error.data } : {}),
    });
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'bad_request', message: message(req.lang, 'bad_request') });
  }
  console.error(error);
  return res.status(500).json({ code: 'server_error', message: message(req.lang, 'server_error') });
}
