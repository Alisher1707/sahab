/**
 * Mock: ro'yxat sahifalari uchun "server" — qidiruv, universal filtr, sahifalash, facet'lar.
 */

import { ALL_BRANCHES } from '@/config/routes';
import { applyTree, facetCounts, isRuleEmpty, parseTree } from '@/utils/filterTree';

import {
  groupAccessors,
  groupsSchema,
  paymentStates,
  studentAccessors,
  studentStates,
  studentsSchema,
} from './mockFilterSchemas';
import { rosterGroups, rosterStudents } from './mockRoster';

const MODULES = {
  students: {
    rows: rosterStudents,
    schema: studentsSchema,
    accessors: studentAccessors,
    search: (s) => [s.full_name, s.phone_number],
  },
  groups: {
    rows: rosterGroups,
    schema: groupsSchema,
    accessors: groupAccessors,
    search: (g) => [g.name, g.course, g.teacher],
    // Shart qo'yilmasa — arxivlanganlarsiz (prod sxemasidagi izoh)
    defaultScope: (rows, tree) =>
      tree.rules.some((r) => r.field === 'status')
        ? rows
        : rows.filter((g) => g.status !== 'archived'),
  },
};

const matchesSearch = (values, search) => {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  const digits = needle.replace(/\D/g, '');
  return values.some((v) => {
    const text = String(v ?? '').toLowerCase();
    return (
      text.includes(needle) || (digits.length >= 3 && text.replace(/\D/g, '').includes(digits))
    );
  });
};

function scoped(module, branchId, { search = '', f } = {}) {
  const config = MODULES[module];
  const tree = parseTree(f);
  let rows = config
    .rows(branchId ?? ALL_BRANCHES)
    .filter((row) => matchesSearch(config.search(row), search));
  if (config.defaultScope) rows = config.defaultScope(rows, tree);
  return { config, tree, rows };
}

export const mockLists = {
  schema(module) {
    return MODULES[module].schema();
  },

  list(module, branchId, { page = 1, pageSize = 50, ...params } = {}) {
    const { config, tree, rows } = scoped(module, branchId, params);
    const filtered = applyTree(rows, tree, config.accessors);
    const start = (page - 1) * pageSize;
    return { items: filtered.slice(start, start + pageSize), count: filtered.length };
  },

  /** Har bir tanlov maydoni bo'yicha sonlar + "Nega shuncha?" qadamlari */
  facets(module, branchId, params = {}) {
    const { config, tree, rows } = scoped(module, branchId, params);
    const schema = config.schema();
    const keys = schema.sections
      .flatMap((section) => section.fields)
      .filter((field) => field.type === 'choice' || field.type === 'relation')
      .map((field) => field.key);
    const rules = tree.rules.filter((rule) => !isRuleEmpty(rule));
    const steps = rules.map((_, index) => ({
      index,
      count: applyTree(rows, { ...tree, rules: rules.slice(0, index + 1) }, config.accessors)
        .length,
    }));
    return {
      counts: facetCounts(rows, tree, config.accessors, keys),
      total: applyTree(rows, tree, config.accessors).length,
      base: rows.length,
      steps,
    };
  },

  /** Talabalar sahifasidagi chiplar (prod: dashboard statistikasi) */
  studentStats(branchId) {
    const students = rosterStudents(branchId ?? ALL_BRANCHES);
    const has = (fn, value) => students.filter((s) => fn(s).includes(value)).length;
    return {
      active: has(studentStates, 'active'),
      trial: has(studentStates, 'trial'),
      frozen: has(studentStates, 'frozen'),
      debtors: has(paymentStates, 'debtor'),
      notAttending: 0,
      // Prod'da jami qarz to'lovlar moduli bo'yicha hisoblanadi; namuna tashkilotda to'lov yo'q
      totalDebt: 0,
      totalOldDebt: 0,
    };
  },
};
