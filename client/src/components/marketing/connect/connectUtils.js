/** Ulanish salomatligi → badge rangi */
export const healthTone = (health) =>
  health?.status === 'error' ? 'danger' : health?.status === 'warn' ? 'warning' : 'success';
