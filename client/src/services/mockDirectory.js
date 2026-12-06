/**
 * Mock rejimdagi qidiruv uchun namunaviy ma'lumotnoma (o'ylab topilgan ismlar).
 * Ma'lumot faqat "IT Live sayxun" filialida bor — prod'dagi kabi ikkinchi filial bo'sh.
 */

import { ALL_BRANCHES, MOCK_BRANCHES } from './mockData';

const [SAYXUN] = MOCK_BRANCHES;
const uid = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const person = (prefix, n, title, phone) => ({
  id: uid(prefix, n),
  branchId: SAYXUN.id,
  title,
  subtitle: phone,
});

const DIRECTORY = {
  students: [
    ['Aliyev Sardor', '+998901112233'],
    ['Karimova Nilufar', '+998935551204'],
    ['Rashidov Anvar', '+998977003311'],
    ['Tursunova Madina', '+998946220918'],
    ['Valiyev Bekzod', '+998998104455'],
    ['Nazarova Dilnoza', '+998901903377'],
    ['Ergashev Javohir', '+998935067712'],
    ['Usmonov Doniyor', '+998977441029'],
  ].map(([name, phone], i) => person('a1a1a1a1', i + 1, name, phone)),
  groups: [
    ['Frontend 1', 'Du/Chor/Ju · 14:00'],
    ['Python asoslari', 'Se/Pa/Sha · 10:00'],
    ['Ingliz tili A2', 'Du/Chor/Ju · 16:00'],
  ].map(([name, info], i) => person('b2b2b2b2', i + 1, name, info)),
  teachers: [
    ['Sultonov Anvar', '+998901234560'],
    ['Qodirova Malika', '+998935432101'],
  ].map(([name, phone], i) => person('c3c3c3c3', i + 1, name, phone)),
  staff: [
    ['Sattorov Ilhom', '+998901230055'],
    ['Abdullayeva Shahnoza', '+998977650012'],
  ].map(([name, phone], i) => person('d4d4d4d4', i + 1, name, phone)),
  courses: [
    ['Frontend dasturlash', '6 oy'],
    ['Python dasturlash', '5 oy'],
    ['Ingliz tili', '8 oy'],
  ].map(([name, info], i) => person('e5e5e5e5', i + 1, name, info)),
  rooms: [
    ['1-xona', '12 kishilik'],
    ['2-xona', '16 kishilik'],
  ].map(([name, info], i) => person('f6f6f6f6', i + 1, name, info)),
  leads: [['Hamidov Akmal', '+998935558899']].map(([name, phone], i) =>
    person('a7a7a7a7', i + 1, name, phone),
  ),
};

const RESULTS_LIMIT = 5;
const normalize = (value) => value.toLowerCase().replace(/[\s+()-]/g, '');

/** Kategoriya bo'yicha natijalar: { students: { count, results: [...] }, ... } */
export function searchDirectory(query, branchId) {
  const needle = normalize(query);

  return Object.fromEntries(
    Object.entries(DIRECTORY).map(([key, items]) => {
      const matches = items.filter(
        (item) =>
          (branchId === ALL_BRANCHES || item.branchId === branchId) &&
          (normalize(item.title).includes(needle) ||
            normalize(item.subtitle ?? '').includes(needle)),
      );
      return [key, { count: matches.length, results: matches.slice(0, RESULTS_LIMIT) }];
    }),
  );
}
