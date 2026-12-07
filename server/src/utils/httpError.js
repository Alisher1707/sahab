/**
 * API xatosi: prod kabi `{ code, message }` qaytadi.
 * message — Accept-Language bo'yicha tarjima (`messages.js`), code — mijoz uchun barqaror kalit.
 */
export class HttpError extends Error {
  constructor(status, code, { message, details, data } = {}) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.details = details;
    this.data = data;
  }
}

export const badRequest = (code = 'bad_request', options) => new HttpError(400, code, options);
export const unauthorized = (code = 'not_authenticated', options) =>
  new HttpError(401, code, options);
export const forbidden = (code = 'permission_denied', options) => new HttpError(403, code, options);
export const notFound = (code = 'not_found', options) => new HttpError(404, code, options);
export const conflict = (code = 'conflict', options) => new HttpError(409, code, options);
