import { resolveLanguage } from '#src/utils/i18n.js';

/** req.lang — javob matnlari tili (Accept-Language) */
export function language(req, res, next) {
  req.lang = resolveLanguage(req.headers['accept-language']);
  next();
}
