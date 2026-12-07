import { formatNumber } from '@/utils/number';

const fmtDate = (value) => {
  if (!value) return '…';
  const [y, m, d] = String(value).slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};

const optionLabel = (field, value) =>
  field.options?.find((option) => String(option.value) === String(value))?.label ?? String(value);

const numberText = (field, value) => (field.type === 'money' ? formatNumber(value) : String(value));

/**
 * Shartni matnga aylantiradi (chip va maydon qutisi uchun).
 * Natija: { op, values: [{ key, label }], negated, presence }
 */
export function describeRule(rule, field, t) {
  if (rule.op === 'empty' || rule.op === 'not_empty') {
    return {
      op: rule.op === 'empty' ? t('filters:chip.empty') : t('filters:chip.filled'),
      values: [],
      presence: true,
    };
  }

  switch (field.type) {
    case 'text':
      return {
        op: rule.op === 'contains' ? null : t(`filters:editor.text.${rule.op}`).toLowerCase(),
        values: [{ key: rule.value, label: `«${rule.value}»` }],
        negated: rule.op === 'not_contains',
      };
    case 'number':
    case 'money':
      if (rule.op === 'between') {
        const [a, b] = rule.value;
        return {
          op: null,
          values: [
            {
              key: 'range',
              label: `${a == null ? '…' : numberText(field, a)}–${b == null ? '…' : numberText(field, b)}`,
            },
          ],
        };
      }
      return {
        op: t(`filters:chip.num.${rule.op}`),
        values: [{ key: 'n', label: numberText(field, rule.value) }],
      };
    case 'date':
      if (rule.op === 'period') {
        const period = field.periods?.find((p) => p.key === rule.value);
        return { op: null, values: [{ key: rule.value, label: period?.label ?? rule.value }] };
      }
      return {
        op: null,
        values: [{ key: 'range', label: `${fmtDate(rule.value[0])} – ${fmtDate(rule.value[1])}` }],
      };
    default:
      return {
        op: rule.op === 'not_in' ? t('filters:row.except') : null,
        values: rule.value.map((v) => ({ key: String(v), label: optionLabel(field, v) })),
        negated: rule.op === 'not_in',
      };
  }
}

/** Chip matni: "Jinsi: Qiz bola" / "Yoshi: kamida 10" */
export function ruleChipText(rule, field, t) {
  const { op, values, negated } = describeRule(rule, field, t);
  const shown = values.slice(0, 2).map((v) => v.label);
  const rest = values.length - shown.length;
  let value = shown.join(', ') + (rest > 0 ? ` +${rest}` : '');
  if (negated && field.type !== 'text') value = t('filters:chip.except', { value });
  if (negated && field.type === 'text') value = t('filters:chip.notContains', { value });
  return { field: field.label, op: negated ? null : op, value };
}
