/**
 * Ilova bo'ylab qisqa xabarlar (toast). Komponentlardan tashqarida ham chaqiriladi:
 *   toast.success('Saqlandi'); toast.error('Xatolik');
 */
const listeners = new Set();
let nextId = 1;

function push(type, title, description) {
  const item = { id: nextId++, type, title, description };
  listeners.forEach((listener) => listener(item));
  return item.id;
}

export const toast = {
  success: (title, description) => push('success', title, description),
  error: (title, description) => push('danger', title, description),
  warning: (title, description) => push('warning', title, description),
  info: (title, description) => push('info', title, description),
};

export function subscribeToasts(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
