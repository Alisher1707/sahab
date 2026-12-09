# Sahab

Ta'lim markazlari uchun CRM (o'quvchilar, guruhlar, davomat, sotuv, moliya, HR). Production versiyasini (`*.sahab.uz`, API: `api.sahab.uz/api/v1`) noldan, dizayn va funksionallik bo'yicha 1:1 qayta qurish.

## Stack
- Frontend: React 19 + Vite + JavaScript + Tailwind CSS v4 (`client/`)
- Backend: Node.js 24 + Express 5 (ESM, `#src/*` alias), zod, JWT (`server/`)
- DB: PostgreSQL 16 (docker-compose, `sahab-db`, port 5432), SQL migratsiyalar `server/src/db/migrations`

## Ishga tushirish
- Frontend: `cd client && npm run dev` (port 5173)
- DB: `docker compose up -d db`
- Backend: `cd server && npm run db:migrate && npm run db:seed && npm run dev` (port 5000). Toza baza: `npm run db:reset`
- Lokal kirish (seed admin): `992360631` / `992360631`
- Qaysi modullar haqiqiy API'da: `client/.env` → `VITE_API_LIVE=auth,account,students,groups,search,marketing,sales,dashboard` (qolganlari mock; dashboard — bosh sahifa kartalari, davomat va sifat qatori, o'sish, tushum/qarz va oylik grafik; xarajatlar moduli yo'q — xarajat 0)
- Yuklangan fayllar (to'lov cheklari): `server/uploads/` (`UPLOAD_DIR`, git'ga kirmaydi). Kunlik billing (rejalashtirilgan chiqishlar, kechiktirilgan yechuvlar) server ichida har soatda ishlaydi
- Marketing: post mediasi va brend logosi `/media/...` orqali ochiq (Vite proxy). Rejalashtirilgan postlar har daqiqada, marketing qoidalari har soatda server ichida ishlaydi. Sayt formalari ochiq: `/f/:token`, `/f/:token/embed.js`, `POST /api/v1/public/forms/:token/` (CORS `*`). Meta/YouTube ulanishi uchun `META_APP_ID/SECRET`, `GOOGLE_CLIENT_ID/SECRET` (bo'lmasa — "platformada sozlanmagan")
- Sotuv → Ijtimoiy tarmoqlar (`/sales/social`): tizim varonkasi (`pipelines.system_key = 'social'`, ro'yxatda ko'rinmaydi), API `/marketing/social/...`, `/marketing/comment-rules/`. AI kaliti — `AI_API_KEY`
- HR → Davomat (`/hr/davomat/:tab`, API `/davomat/...`): ustozlar darslari bo'yicha, xodimlar markaz yoki o'z jadvali bo'yicha kutiladi (`server/src/modules/hr/davomat.engine.js`). Belgilar Telegram bot (token — sozlamalarda) yoki qo'lda. Namuna: `node --env-file=.env src/db/seedDavomat.js`
- Sifat nazoratchi (`/reports/quality`, API `/quality/...`): qoidalar `server/src/modules/quality/quality.engine.js` da, server ichida har soatda yuradi ("Qayta hisoblash" — darhol). Dars jadvali — `/management/schedule/`
- Talaba qo'shish: «Lidlar bo'limi» sozlamasi (`organizations.settings.student_lead_stage`) bo'yicha Sotuvda lid kartasi ochiladi; tanlanmasa — faqat guruhga qo'shilganda, filial varonkasining sinov ustunida (`server/src/modules/sales/studentLead.js`). Talaba rasmi `POST /api/v1/media/upload/` (JPG/PNG/GIF/WEBP, 5 MB) orqali `uploads/images/` ga yuklanadi va `/media/images/...` URL bilan saqlanadi. Forma oynalari yozilgan ma'lumot bilan yopilishdan oldin tasdiq so'raydi (`useCloseGuard`)
- Qidiruv paneli (API `/management/global-search/`): o'quvchilar, guruhlar (nomi/ustozi/xonasi/kursi bo'yicha), ustozlar, xodimlar, xonalar — natijalar `/teacher/:id`, `/staff/:id`, `/settings/rooms` sahifalariga olib boradi (API `server/src/modules/hr/people.routes.js`; profildagi davomat — `/davomat/people/:key/month/`)
- Eski URL filtrlari (`students?studentStatus=active`, `groups?status=active`) `utils/legacyFilters.js` orqali `f` ga o'giriladi

## Tuzilma
```
client/
  public/            logo/, img/sky/ (bulutlar), flags/, manifest.webmanifest
  src/
    app/             App, router, guards (loader'lar), queryClient, providers (Query, Theme)
    components/
      ui/            Button, TextInput, PasswordInput, PhoneInput, FormField, Alert, DropdownMenu,
                     Popover, Modal, MonthPicker, DateRangePicker, Spinner
      common/        ThemeToggle, LanguageSwitcher, InstallAppButton, SahabLogo
      layout/        AuthLayout, CloudScene, AppLayout, helpMode (context), sidebar/
      auth/          AuthHeading, OrganizationBadge
      students/      list/ (ommaviy amallar oynalari), detail/ (talaba sahifasi: tabs/, modals/), addStudent/
      marketing/     Havola va QR (LinkFormModal, QrParts), BrandIcons, Kampaniyalar (CampaignTable, CampaignSections),
                     connect/ (Ulash kartalari, sozlamalar), posts/ (kalendar, post oynasi, shablonlar),
                     reports/ (kanallar, Facebook, postlar, organik, qoidalar va prognoz)
      sales/         PipelineFormModal, board/ (SalesBoard — prod doskasi: sarlavha, filtr, eslatma chiplari, chevron
                     ustunlar, lid kartochkasi, ro'yxat ko'rinishi, oynalar), lead/ (anketa, faoliyat),
                     sources/ (sayt formalari paneli), social/ (Ijtimoiy tarmoqlar: holat qatori, AI oynalari)
      groups/        GroupFormModal, GroupListModals, detail/ (guruh sahifasi: sarlavha, o'quvchilar, davomat jurnali
                     va sana amallari, chegirmalar, imtihonlar, izohlar, tarix)
    pages/           auth/, dashboard/, reports/ (davomat hisoboti), hr/ (xodimlar davomati) (DashboardPage, cards.js, components/), ComingSoonPage, NotFoundPage
    hooks/           useTheme, useAccount, useDashboard, useBranchId, useToday, useElementWidth, ...
    services/        api (axios), *.service.js, tokenStorage, mocks (vaqtinchalik)
    i18n/            prod/{uz,ru,en}/*.json (prod tarjimalari, namespace'lar), locales/ (bizniki), uzAlphabet
    config/          env, routes (ROUTES, BRANCH_PAGES, branchPath)
    utils/           cn, phone, storage, date, number
    styles/          index.css (Tailwind + @theme), tokens.css, phone-input.css, cloud-scene.css
```

## Qoidalar
- Javob va izohlar o'zbek tilida. Kod, nomlar va commit xabarlari inglizcha.
- Dizayn prod bilan 1:1. Ranglar faqat `styles/tokens.css` dagi tokenlardan (`bg-ctl`, `text-secondary`, `border-glass-line` ...), qo'lda rang yozilmaydi.
- Prod'da mavjud matnlar `i18n/prod` namespace'laridan olinadi (`useTranslation('student')`), yangilari — `locales/` ga.
- Har bir matn i18n orqali (`uz.json`, `ru.json`, `en.json` — uchalasi ham to'ldiriladi). O'zbekcha matn odatiy lotinda yoziladi, `uzAlphabet.js` uni prod ko'rinishiga (ö, ğ, ş, ç) o'giradi.
- Marshrutlar faqat `config/routes.js` orqali. Tizim ichidagi sahifalar prod kabi `/:branchId/...` (`branchPath()`).
- Oy va hafta nomlari `utils/date.js` da (prod'da ular yangi alifboga o'girilmaydi).
- API chaqiruvlari faqat `services/` orqali, komponentlarda TanStack Query hook'lari bilan.
- Prettier formatiga amal qil: o'zgarishdan keyin `npm run format` va `npm run lint`.
- Maxfiy ma'lumot faqat `.env`da. Yangi o'zgaruvchi qo'shilsa, `.env.example` ni ham yangila.
- Yangi paket o'rnatishdan oldin sababini ayt.
