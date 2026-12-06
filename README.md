# Sahab — Ta'lim platformasi

Ta'lim markazlari uchun CRM: o'quvchilar, guruhlar, davomat, sotuv, moliya va HR — bir tizimda, har filialda.

## Stack

| Qism | Texnologiyalar |
|---|---|
| Frontend (`client/`) | React 19, Vite, JavaScript, Tailwind CSS v4, React Router, TanStack Query, i18next (uz/ru/en), react-hook-form + zod |
| Backend (`server/`) | Node.js + Express — keyingi bosqich |
| Ma'lumotlar bazasi | PostgreSQL — keyingi bosqich |

## Ishga tushirish

```bash
cd client
cp .env.example .env   # birinchi marta
npm install
npm run dev            # http://localhost:5173
```

## Frontend skriptlari

| Buyruq | Vazifasi |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (`dist/`) |
| `npm run preview` | Build'ni lokal ko'rish |
| `npm run lint` | oxlint tekshiruvi |
| `npm run format` | Prettier bilan formatlash |

## `.env` (client)

| O'zgaruvchi | Tavsif |
|---|---|
| `VITE_API_URL` | API prefiksi (standart `/api/v1`) |
| `VITE_PROXY_TARGET` | Dev'da `/api` yo'naltiriladigan backend manzili |
| `VITE_API_MOCK` | `true` — backend tayyor bo'lguncha vaqtinchalik javoblar |
| `VITE_SUPPORT_TELEGRAM_URL` | Qo'llab-quvvatlash Telegram havolasi |
| `VITE_MOCK_PHONE`, `VITE_MOCK_PASSWORD` | Mock rejimdagi test akkaunt (backend ulanguncha) |
