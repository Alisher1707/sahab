/**
 * Universal filtr daraxti (prod `f` URL parametri):
 *   { op: 'and', rules: [{ field, op, value }] }
 *
 * Operatorlar maydon turiga qarab:
 *   choice/relation — in | not_in | empty | not_empty   (value: string[])
 *   text            — contains | not_contains | eq | starts_with (value: string)
 *   number/money    — gte | lte | eq | between | empty | not_empty (value: number | [a, b])
 *   date            — period (value: kalit) | between ([from, to]) | empty | not_empty
 */

export const EMPTY_TREE = { op: 'and', rules: [] };

export function parseTree(raw) {
  if (!raw) return EMPTY_TREE;
  try {
    const tree = JSON.parse(raw);
    return Array.isArray(tree?.rules) ? { op: tree.op ?? 'and', rules: tree.rules } : EMPTY_TREE;
  } catch {
    return EMPTY_TREE;
  }
}

export const serializeTree = (tree) => (tree.rules.length ? JSON.stringify(tree) : null);

/** Qiymati bo'sh shart (masalan, hech narsa tanlanmagan "in") — hisobga olinmaydi */
export function isRuleEmpty(rule) {
  if (!rule) return true;
  if (rule.op === 'empty' || rule.op === 'not_empty') return false;
  const { value } = rule;
  if (Array.isArray(value)) return value.length === 0 || value.every((v) => v === '' || v == null);
  return value === '' || value === null || value === undefined;
}

/** Maydon uchun shartni qo'yadi / almashtiradi; op === null bo'lsa — olib tashlaydi */
export function setRule(tree, field, op, value) {
  const rules = tree.rules.filter((rule) => rule.field !== field);
  if (op === null) return { ...tree, rules };
  const next = { field, op, value };
  if (isRuleEmpty(next)) return { ...tree, rules };
  const index = tree.rules.findIndex((rule) => rule.field === field);
  if (index === -1) return { ...tree, rules: [...rules, next] };
  return { ...tree, rules: [...rules.slice(0, index), next, ...rules.slice(index)] };
}

/* ---------- Sana davrlari ---------- */

const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const weekStart = (d) => addDays(d, -((d.getDay() + 6) % 7));

/** Davr kaliti → [from, to] (ikkalasi ham kun boshi, to — shu kun ichida) */
export function periodRange(key, now = new Date()) {
  const today = day(now);
  switch (key) {
    case 'today':
      return [today, today];
    case 'yesterday':
      return [addDays(today, -1), addDays(today, -1)];
    case 'tomorrow':
      return [addDays(today, 1), addDays(today, 1)];
    case 'this_week':
      return [weekStart(today), addDays(weekStart(today), 6)];
    case 'last_week':
      return [addDays(weekStart(today), -7), addDays(weekStart(today), -1)];
    case 'last_7':
      return [addDays(today, -6), today];
    case 'next_7':
      return [today, addDays(today, 6)];
    case 'last_30':
      return [addDays(today, -29), today];
    case 'this_month':
      return [
        new Date(today.getFullYear(), today.getMonth(), 1),
        new Date(today.getFullYear(), today.getMonth() + 1, 0),
      ];
    case 'last_month':
      return [
        new Date(today.getFullYear(), today.getMonth() - 1, 1),
        new Date(today.getFullYear(), today.getMonth(), 0),
      ];
    case 'this_year':
      return [new Date(today.getFullYear(), 0, 1), new Date(today.getFullYear(), 11, 31)];
    default:
      return null;
  }
}

/* ---------- Mijoz tomonida baholash (mock va lokal ro'yxatlar uchun) ---------- */

const isBlank = (v) =>
  v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

const toDay = (value) => {
  if (!value) return null;
  if (value instanceof Date) return day(value);
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Bitta shartni qatorga qo'llaydi. `raw` — maydonning qatordagi qiymati (massiv bo'lishi mumkin) */
export function matchRule(raw, rule, type) {
  if (rule.op === 'empty') return isBlank(raw);
  if (rule.op === 'not_empty') return !isBlank(raw);

  if (type === 'text') {
    const hay = String(raw ?? '').toLowerCase();
    const needle = String(rule.value ?? '').toLowerCase();
    if (rule.op === 'contains') return hay.includes(needle);
    if (rule.op === 'not_contains') return !hay.includes(needle);
    if (rule.op === 'eq') return hay === needle;
    if (rule.op === 'starts_with') return hay.startsWith(needle);
    return true;
  }

  if (type === 'number' || type === 'money') {
    if (isBlank(raw)) return false;
    const n = Number(raw);
    if (rule.op === 'gte') return n >= rule.value;
    if (rule.op === 'lte') return n <= rule.value;
    if (rule.op === 'eq') return n === rule.value;
    if (rule.op === 'between') {
      const [a, b] = rule.value;
      return (a == null || n >= a) && (b == null || n <= b);
    }
    return true;
  }

  if (type === 'date') {
    const date = toDay(raw);
    if (!date) return false;
    const range = rule.op === 'period' ? periodRange(rule.value) : rule.value?.map((v) => toDay(v));
    if (!range) return true;
    const [from, to] = range;
    return (!from || date >= from) && (!to || date <= to);
  }

  // choice / relation / boolean
  const values = (Array.isArray(raw) ? raw : [raw]).map(String);
  const hit = rule.value.some((v) => values.includes(String(v)));
  return rule.op === 'not_in' ? !hit : hit;
}

/**
 * Qatorlarni daraxt bo'yicha filtrlaydi.
 * `accessors` — { [fieldKey]: { type, get(row) } }
 */
export function applyTree(rows, tree, accessors) {
  const rules = tree.rules.filter((rule) => accessors[rule.field] && !isRuleEmpty(rule));
  if (!rules.length) return rows;
  return rows.filter((row) =>
    rules.every((rule) => {
      const { type, get } = accessors[rule.field];
      return matchRule(get(row), rule, type);
    }),
  );
}

/** Tanlov maydonlari uchun har bir qiymat bo'yicha sonlar (shu maydon shartisiz) */
export function facetCounts(rows, tree, accessors, fieldKeys) {
  const counts = {};
  for (const key of fieldKeys) {
    const acc = accessors[key];
    if (!acc) continue;
    const others = { ...tree, rules: tree.rules.filter((rule) => rule.field !== key) };
    const scope = applyTree(rows, others, accessors);
    const bucket = {};
    for (const row of scope) {
      const raw = acc.get(row);
      const values = Array.isArray(raw) ? raw : [raw];
      for (const v of values) {
        if (isBlank(v)) continue;
        bucket[String(v)] = (bucket[String(v)] ?? 0) + 1;
      }
      if (isBlank(raw)) bucket.__empty = (bucket.__empty ?? 0) + 1;
    }
    counts[key] = bucket;
  }
  return counts;
}
