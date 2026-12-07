# Sahab — prod'ni 1:1 ko'chirish rejasi

Manba: `https://it-live-academy.sahab.uz` (prod). Marshrutlar prod bundle'dan olingan (221 yo'l).
Har bir bo'lim uchun ish tartibi: **prod'da o'rganish → qurish → prod bilan solishtirish → commit**.
Matnlar `client/src/i18n/prod/{uz,ru,en}/*.json` (prod tarjimalari) dan olinadi.

Holat belgilari: ✅ tayyor · 🔄 jarayonda · ⬜ navbatda

## 0. Asos
- ✅ Loyiha skeleti, dizayn tokenlari, 2 tema, 3 til, prod tarjima fayllari
- ✅ Auth: `/auth/login`, `/auth/reset-otp`
- ⬜ Auth: `/auth/reset-password`, `/auth/create-business`, `/auth/magic`, `/role-pick`

## 1. Karkas (sidebar va umumiy oynalar)
- ✅ Sidebar, yig'ish, yordam rejimi, filial tanlash (+ `/all`), qidiruv paneli
- ✅ Talaba qo'shish oynasi
- ✅ Menyu yon panellari: Marketing, Sotuv, HR, Moliya, Kitoblar, Sozlamalar
- ✅ Bildirishnomalar paneli, `/notifications`, `/notifications/settings`
  (Import natijalari oynasi va jonli WebSocket yangilanishlari — backend bosqichida)
- 🔄 Profil menyusi (rol, tema, til, chiqish), Yordam hujjatlari, AI yordamchi
- ✅ Dars jadvali paneli (dashboard, Ctrl + D): kunlar, Hozir, qidiruv, filtr, ötmiş rejimi, ranglar, masshtab, to'liq ekran, filial tablari
  (Karta ustidagi rang/izoh/o'quvchilar oynalari — navbatda)

## 2. Bosh sahifa
- ✅ Dashboard (kartalar, grafiklar, jadvallar, yordam rejimi)

## 3. Talabalar
- ✅ `students` ro'yxati (filtrlar, ustunlar, saralash, eksport CSV)
  (Import, SMS, tahrirlash, birlashtirish, faollashtirish — tugmalar bor, oynalari navbatda)
- ⬜ `students/:studentId` (guruhlar, to'lovlar, izohlar, vazifalar, tarix, SMS) va undagi oynalar
  (to'lov, chegirma, qaytarish, ayirish, ko'chirish, muzlatish, arxivlash)

## 4. Guruhlar
- ✅ `groups` ro'yxati (filtrlar, ustunlar, eksport CSV; qatorlarni sudrab tartiblash — navbatda)
- ⬜ `groups/create`, `:groupId/edit|sms|delete`
- ⬜ `groups/:groupId` (o'quvchilar, davomat, imtihonlar `create-exam`, `exams/:examId/results`, chegirma)

## 5. Sotuv bo'limi
- ⬜ `sales` varonkalar (kanban), `pipelines/create`, `pipelines/:pipelineId`, lid kartasi
- ⬜ `chats`, `lead-sources`, `settings-history`, `withdrawn`, `sales/social`, `sales/jadval`
- ⬜ Hisobotlar: `reports/sales`, `reports/calls`, `reports/call-quality`, `my-calls`

## 6. Marketing
- ⬜ `marketing`, `connect`, `campaigns`, `links`, `posts`, `reports/:tab`, `social`

## 7. O'quv
- ✅ `oquv/ltv` (10 kesim, drill-down, jalb xarajati, o'quvchilar oynasi, Modme tarixi oynasi)
- ✅ `oquv/qolish` (umumiy, kelgan oyi va kurs, sabablar, xavf ostida, muzlatganlar, sozlamalar, natija)
  (Eksport hozircha CSV; prod'da xlsx — backend bosqichida)
- ⬜ Kurslar `course/:courseId`, materiallar `material/:materialId`, darslar

## 8. HR
- ⬜ `hr/org-chart`, `hr/recruiting/*`, `hr/davomat`, `teachers`, `teacher/:teacherId`, `staff`, `staff/:staffId`

## 9. Moliya
- ⬜ `finance/all-payments`, `expenses` (+ `trash`), `debtors`, `salary`, `my-funds`, `branch-fund/history`
- ⬜ `reports/finance`, `my-salary`

## 10. Kitoblar
- ⬜ `books`, `sell`, `sales`, `inventory`, `arrivals`, `stock`, `catalog`, `expenses`, `finance`

## 11. Hisobotlar
- ⬜ `reports`, `templates`, `attendance`, `dashboard`, `quality` (+ `settings`), `branches-map`

## 12. Sozlamalar (`settings/*`)
- ⬜ general, profile, suggestions, my-menu, sms-settings, courses, materials, rooms, archive, holidays,
  withdrawn-students, schedule, tags, organization, receipt, offers, payment-methods, roles, templates,
  sabablar (archive/freezing/refund/deduction), attendance shablonlari, expense-categories
- ⬜ Integratsiyalar: amocrm, bitrix24, onlinepbx, sahab-mobile, telegram-bots, ai, partner-api, migration,
  kassir, quality, call-quality, landing-page

## 13. Boshqa
- ⬜ `proposals`, `surveys`, `quality/my`, `my-students`
- ⬜ O'quvchi kabineti: `/student`, `/student/pick` (profil, davomat, to'lovlar, materiallar)
- ⬜ Davomat kiosk: `/tg/davomat`, `/davomat-ekran/:key`

## 14. Backend (Node.js + Express + PostgreSQL)
- ⬜ Frontend tugagach: `services/` dagi har bir endpoint uchun API, mock'lar o'chiriladi

## Cheklovlar
- Prod'da ma'lumot yaratuvchi/o'chiruvchi tugmalar bosilmaydi (haqiqiy ma'lumot o'zgaradi);
  ularning mantig'i prod kodi va tarjimalaridan olinadi.
- Prod akkauntida ma'lumot kam: to'lgan holatlar "IT Live sayxun" filialidan o'rganiladi.
