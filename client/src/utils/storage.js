/**
 * localStorage uchun xavfsiz o'rov: private rejimda yoki bloklangan holatda ham ilova yiqilmaydi.
 */
export const storage = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // saqlab bo'lmasa — jim o'tib ketamiz
    }
  },

  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // e'tiborsiz qoldiramiz
    }
  },

  getJSON(key) {
    const raw = this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  setJSON(key, value) {
    this.set(key, JSON.stringify(value));
  },
};
