/**
 * Ilova bo'ylab qisqa xabarlar (toast). Komponentlardan tashqarida ham chaqiriladi:
 *   toast.success('Saqlandi'); toast.error('Xatolik');
 */
const listeners = new Set();
let nextId = 1;

/** options: { action?: { label, onClick }, duration?: ms } — prod toast amallari va autoHiding */
function push(type, title, description, options = {}) {
  const item = { id: nextId++, type, title, description, ...options };
  listeners.forEach((listener) => listener(item));
  return item.id;
}

export const toast = {
  success: (title, description, options) => push('success', title, description, options),
  error: (title, description, options) => push('danger', title, description, options),
  warning: (title, description, options) => push('warning', title, description, options),
  info: (title, description, options) => push('info', title, description, options),
};

export function subscribeToasts(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
