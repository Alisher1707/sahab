/**
 * Prod'dagi o'zbek matnlari yangi lotin harflari bilan ko'rsatiladi:
 *   o' → ö, g' → ğ, sh → ş, ch → ç  (bosh harflar ham)
 *
 * Tarjimalar odatiy lotin yozuvida saqlanadi (o'qish va tahrirlash oson),
 * yuklanayotganda bir marta shu funksiya orqali o'giriladi.
 * {{interpolation}} qismlariga tegilmaydi.
 */

const APOSTROPHES = "['‘’ʻʼ`]";

const RULES = [
  [new RegExp(`O${APOSTROPHES}`, 'g'), 'Ö'],
  [new RegExp(`o${APOSTROPHES}`, 'g'), 'ö'],
  [new RegExp(`G${APOSTROPHES}`, 'g'), 'Ğ'],
  [new RegExp(`g${APOSTROPHES}`, 'g'), 'ğ'],
  [/SH/g, 'Ş'],
  [/Sh/g, 'Ş'],
  [/sh/g, 'ş'],
  [/CH/g, 'Ç'],
  [/Ch/g, 'Ç'],
  [/ch/g, 'ç'],
];

const PLACEHOLDER = /(\{\{[^}]*\}\}|\$t\([^)]*\))/;

export function toUzAlphabet(text) {
  return text
    .split(PLACEHOLDER)
    .map((part) =>
      PLACEHOLDER.test(part)
        ? part
        : RULES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), part),
    )
    .join('');
}

export function transformResources(resources) {
  return Object.fromEntries(
    Object.entries(resources).map(([key, value]) => [
      key,
      typeof value === 'string' ? toUzAlphabet(value) : transformResources(value),
    ]),
  );
}
