/** Barcha muhit o'zgaruvchilari bitta joyda — kodda process.env to'g'ridan-to'g'ri ishlatilmaydi. */
const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Muhit o'zgaruvchisi topilmadi: ${name} (server/.env)`);
  return value;
};

// Markaz vaqt zonasi: "bugun", oy boshi va vaqt belgilari shu bo'yicha
process.env.TZ ||= process.env.APP_TIMEZONE || 'Asia/Tashkent';

export const env = {
  timezone: process.env.TZ,
  port: Number(process.env.PORT) || 5000,
  databaseUrl: required('DATABASE_URL'),
  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'),
    refreshSecret: required('JWT_REFRESH_SECRET'),
    accessTtl: process.env.JWT_ACCESS_TTL || '1d',
    refreshTtl: process.env.JWT_REFRESH_TTL || '30d',
  },
  // Yuklangan fayllar (to'lov cheklari) — server papkasiga nisbatan yoki mutlaq yo'l
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Serverning tashqi manzili: qisqa havolalar (`/l/:code`) va QR kodlar shu bilan yasaladi
  publicUrl: (process.env.PUBLIC_URL || `http://localhost:${Number(process.env.PORT) || 5000}`)
    .trim()
    .replace(/\/+$/, ''),
  // Marketing integratsiyalari: kalitlar bo'lmasa Ulash sahifasida "platformada sozlanmagan"
  meta: { appId: process.env.META_APP_ID || '', appSecret: process.env.META_APP_SECRET || '' },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  },
  // AI suhbatdosh (Ijtimoiy tarmoqlar doskasi): kalit bo'lmasa — "AI javob bermayapti" (no_key)
  aiApiKey: process.env.AI_API_KEY || '',
  seedAdmin: {
    phone: process.env.SEED_ADMIN_PHONE || '',
    password: process.env.SEED_ADMIN_PASSWORD || '',
  },
};
