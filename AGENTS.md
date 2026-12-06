# Sahab

Ta'lim markazlari uchun CRM (o'quvchilar, guruhlar, davomat, sotuv, moliya, HR). Production versiyasini (`*.sahab.uz`, API: `api.sahab.uz/api/v1`) noldan, dizayn va funksionallik bo'yicha 1:1 qayta qurish.

## Stack
- Frontend: React 19 + Vite + JavaScript + Tailwind CSS v4 (`client/`)
- Backend: Node.js + Express (`server/`, keyingi bosqich)
- DB: PostgreSQL (docker-compose, keyingi bosqich)

## Ishga tushirish
- Frontend: `cd client && npm run dev` (port 5173)
- Backend: `cd server && npm run dev` (port 5000) — hali yaratilmagan

## Tuzilma
```
client/
  public/            logo/, img/sky/ (bulutlar), flags/, manifest.webmanifest
  src/
    app/             App, router, providers (Query, Theme)
    components/
      ui/            Button, TextInput, PasswordInput, PhoneInput, FormField, Alert, DropdownMenu, Spinner
      common/        ThemeToggle, LanguageSwitcher, InstallAppButton, SahabLogo
      layout/        AuthLayout, CloudScene
      auth/          AuthHeading, OrganizationBadge
    pages/           marshrut sahifalari (auth/LoginPage, auth/ResetOtpPage, NotFoundPage)
    hooks/           useTheme, useInstallPrompt, useOrganization
    services/        api (axios), *.service.js, tokenStorage, mocks (vaqtinchalik)
    i18n/            uz/ru/en, uzAlphabet (o' → ö, sh → ş ...)
    config/          env, routes
    utils/           cn, phone, storage
    styles/          index.css (Tailwind + @theme), tokens.css, phone-input.css, cloud-scene.css
```

## Qoidalar
- Javob va izohlar o'zbek tilida. Kod, nomlar va commit xabarlari inglizcha.
- Dizayn prod bilan 1:1. Ranglar faqat `styles/tokens.css` dagi tokenlardan (`bg-ctl`, `text-secondary`, `border-glass-line` ...), qo'lda rang yozilmaydi.
- Har bir matn i18n orqali (`uz.json`, `ru.json`, `en.json` — uchalasi ham to'ldiriladi). O'zbekcha matn odatiy lotinda yoziladi, `uzAlphabet.js` uni prod ko'rinishiga (ö, ğ, ş, ç) o'giradi.
- Marshrutlar faqat `config/routes.js` dagi `ROUTES` orqali.
- API chaqiruvlari faqat `services/` orqali, komponentlarda TanStack Query hook'lari bilan.
- Prettier formatiga amal qil: o'zgarishdan keyin `npm run format` va `npm run lint`.
- Maxfiy ma'lumot faqat `.env`da. Yangi o'zgaruvchi qo'shilsa, `.env.example` ni ham yangila.
- Yangi paket o'rnatishdan oldin sababini ayt.
