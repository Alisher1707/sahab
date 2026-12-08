/**
 * Jadval daftari: kataklar va formulalar. Formulalar: =SUM(A1:B3), =AVERAGE, =MIN, =MAX, =COUNT,
 * katak havolalari (B2) va + - * / ( ) bilan arifmetika. Sikl va xato — maxsus belgilar.
 */
export const colName = (index) => {
  let name = '';
  let n = index + 1;
  while (n > 0) {
    const rest = (n - 1) % 26;
    name = String.fromCharCode(65 + rest) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
};

const colIndex = (letters) =>
  [...letters].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1;

export const cellId = (col, row) => `${colName(col)}${row + 1}`;

const parseRef = (ref) => {
  const match = /^([A-Z]+)(\d+)$/.exec(ref);
  return match ? { col: colIndex(match[1]), row: Number(match[2]) - 1 } : null;
};

function expandRange(range) {
  const [a, b] = range.split(':').map(parseRef);
  if (!a || !b) throw new Error('ref');
  const ids = [];
  for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r += 1) {
    for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c += 1)
      ids.push(cellId(c, r));
  }
  return ids;
}

const FUNCTIONS = {
  SUM: (values) => values.reduce((sum, v) => sum + v, 0),
  AVERAGE: (values) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0),
  MIN: (values) => (values.length ? Math.min(...values) : 0),
  MAX: (values) => (values.length ? Math.max(...values) : 0),
  COUNT: (values) => values.length,
};

export const ERROR = '#ERR';
export const CYCLE = '#CYCLE';

/** Barcha kataklar qiymatini hisoblash: { A1: number | string } */
export function evaluate(cells) {
  const cache = new Map();
  const visiting = new Set();

  const valueOf = (id) => {
    if (cache.has(id)) return cache.get(id);
    if (visiting.has(id)) throw new Error('cycle');
    const raw = cells[id] ?? '';
    let result;
    if (typeof raw === 'string' && raw.startsWith('=')) {
      visiting.add(id);
      try {
        result = compute(raw.slice(1).toUpperCase());
      } catch (error) {
        result = error.message === 'cycle' ? CYCLE : ERROR;
      }
      visiting.delete(id);
    } else {
      const number = Number(String(raw).replace(/\s/g, '').replace(',', '.'));
      result = raw !== '' && Number.isFinite(number) ? number : raw;
    }
    cache.set(id, result);
    return result;
  };

  const numeric = (id) => {
    const value = valueOf(id);
    if (value === CYCLE) throw new Error('cycle');
    if (value === ERROR) throw new Error('err');
    return typeof value === 'number' ? value : null;
  };

  function compute(expression) {
    // Funksiyalar: SUM(A1:A5, B2) → son
    let expr = expression.replace(
      /\b(SUM|AVERAGE|MIN|MAX|COUNT)\(([^()]*)\)/g,
      (match, fn, args) => {
        const values = args
          .split(/[,;]/)
          .map((part) => part.trim())
          .filter(Boolean)
          .flatMap((part) => (part.includes(':') ? expandRange(part) : [part]))
          .map((part) => (/^[A-Z]+\d+$/.test(part) ? numeric(part) : Number(part)))
          .filter((value) => typeof value === 'number' && Number.isFinite(value));
        return `(${FUNCTIONS[fn](values)})`;
      },
    );
    // Katak havolalari → son
    expr = expr.replace(/\b([A-Z]+\d+)\b/g, (ref) => `(${numeric(ref) ?? 0})`);
    if (!/^[\d+\-*/().\s]*$/.test(expr)) throw new Error('err');
    // Faqat raqam va amallar qolgan — xavfsiz hisoblash
    const result = Function(`"use strict"; return (${expr || 0});`)();
    if (!Number.isFinite(result)) throw new Error('err');
    return Math.round(result * 1e6) / 1e6;
  }

  const out = {};
  Object.keys(cells).forEach((id) => {
    try {
      out[id] = valueOf(id);
    } catch {
      out[id] = CYCLE;
    }
  });
  return out;
}

export const formatValue = (value) =>
  typeof value === 'number'
    ? value.toLocaleString('ru-RU').replace(/,/g, ' ').replace(/ /g, ' ')
    : String(value ?? '');
