import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Popover } from '@/components/ui/Popover';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

import { ruleChipText } from './describe';

const chipBase =
  'group inline-flex h-7 max-w-[320px] cursor-pointer items-center gap-1 rounded-full border ps-2.5 pe-1 text-[12px] leading-4 transition-colors';
const chipKinds = {
  plain: 'border-transparent bg-tone-info-bg text-primary hover:border-line-brand',
  negated:
    'border-transparent bg-tone-danger-bg text-primary hover:border-[var(--sh-tone-danger-fg)]',
  presence: 'border-line bg-generic text-primary hover:border-line-brand',
};
const xsFlat =
  'inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-[12px] leading-4 transition-colors';

function RuleChip({ rule, field, onOpen, onRemove }) {
  const { t } = useTranslation('filters');
  const text = ruleChipText(rule, field, t);
  const presence = rule.op === 'empty' || rule.op === 'not_empty';
  const negated = rule.op === 'not_in' || rule.op === 'not_contains';
  const kind = presence ? 'presence' : negated ? 'negated' : 'plain';
  const title = [`${text.field}:`, text.op, text.value].filter(Boolean).join(' ');

  return (
    <span
      role="button"
      tabIndex={0}
      title={title}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
        if (event.key === 'Backspace' || event.key === 'Delete') {
          event.preventDefault();
          onRemove();
        }
      }}
      className={cn(chipBase, chipKinds[kind])}
    >
      <span className="shrink-0 text-secondary">{text.field}:</span>
      {text.op && <span className="shrink-0 text-secondary">{text.op}</span>}
      <span className="truncate font-medium">{text.value}</span>
      <button
        type="button"
        aria-label={t('chip.remove')}
        title={t('chip.remove')}
        onClick={(event) => {
          event.stopPropagation();
          onRemove();
        }}
        className="ms-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-generic-hover hover:text-primary"
      >
        <X size={11} />
      </button>
    </span>
  );
}

/** "Nega shuncha?" — har bir shart ro'yxatni qanchaga qisqartirganini ko'rsatadi */
function ExplainButton({ explain, noun, baseLabel }) {
  const { t } = useTranslation('filters');
  const [open, setOpen] = useState(false);
  if (!explain) return null;
  const { base, steps, total } = explain;
  const bar = (count, danger) => (
    <div className="h-1 w-full overflow-hidden rounded-full bg-generic">
      <div
        className={cn('h-full rounded-full', danger ? 'bg-[var(--sh-tone-danger-fg)]' : 'bg-brand')}
        style={{ width: `${Math.max(2, Math.round((count / Math.max(base, 1)) * 100))}%` }}
      />
    </div>
  );
  const cutIndex = steps.findIndex((step) => step.count === 0);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      placement="bottom-end"
      className="rounded-xl"
      trigger={
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(xsFlat, 'text-text-brand hover:bg-hover')}
        >
          {t('explain.button')}
        </button>
      }
    >
      <div className="flex w-[min(420px,92vw)] flex-col gap-2.5 p-3">
        <span className="text-[15px] leading-5 font-semibold">
          {t('explain.title', { n: formatNumber(total) })}
        </span>
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline gap-2 text-[13px]">
              <span className="min-w-0 flex-1 truncate">{baseLabel}</span>
              <span className="tabular-nums">{formatNumber(base)}</span>
              <span className="w-14" />
            </div>
            {bar(base)}
          </div>
          {steps.map((step, index) => {
            const prev = index ? steps[index - 1].count : base;
            const diff = step.count - prev;
            const cut = index === cutIndex;
            return (
              <div key={`${step.label}${index}`} className="flex flex-col gap-1">
                <div
                  className={cn(
                    'flex items-baseline gap-2 text-[13px]',
                    cut ? 'text-tone-danger-fg' : 'text-primary',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate" title={step.label}>
                    + {step.label}
                  </span>
                  <span className="tabular-nums">{formatNumber(step.count)}</span>
                  <span
                    className={cn(
                      'w-14 text-end text-[11px] tabular-nums',
                      diff < 0 ? 'text-secondary' : 'text-hint',
                    )}
                  >
                    {diff !== 0 ? `−${formatNumber(-diff)}` : ''}
                  </span>
                </div>
                {bar(step.count, cut)}
              </div>
            );
          })}
        </div>
        {cutIndex >= 0 && (
          <div className="rounded-md bg-tone-danger-bg px-2.5 py-1.5 text-[11px]">
            {t('explain.cut')}
          </div>
        )}
        {!steps.length && (
          <span className="text-[11px] text-secondary">
            {t('explain.noConditions', { n: noun(base) })}
          </span>
        )}
      </div>
    </Popover>
  );
}

/**
 * Faol shartlar qatori (prod FilterBar): chiplar, "+ Shart", o'ngda son,
 * "Nega shuncha?" va "Tozalash". Shart bo'lmasa — ko'rinmaydi.
 */
export function FilterBar({ filter, schema, panel, total, noun, explain }) {
  const { t } = useTranslation('filters');
  if (filter.count === 0 || !schema) return null;
  const fieldOf = (key) =>
    schema.sections.flatMap((section) => section.fields).find((field) => field.key === key);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {filter.rules.map((rule) => {
        const field = fieldOf(rule.field);
        if (!field) return null;
        return (
          <RuleChip
            key={rule.field}
            rule={rule}
            field={field}
            onOpen={() => panel.show(rule.field)}
            onRemove={() => filter.removeRule(rule.field)}
          />
        );
      })}
      <button
        type="button"
        title={t('bar.addHint')}
        onClick={() => panel.show()}
        className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-dashed border-line bg-transparent px-2.5 text-[12px] leading-4 whitespace-nowrap text-secondary transition-colors hover:border-line-brand hover:text-text-brand"
      >
        <Plus size={12} aria-hidden="true" />
        {t('bar.add')}
      </button>
      <span className="flex-1" />
      {total !== undefined && (
        <span className="text-[12px] leading-4 text-secondary tabular-nums">{noun(total)}</span>
      )}
      <ExplainButton explain={explain} noun={noun} baseLabel={t('explain.listBase')} />
      <button
        type="button"
        onClick={filter.clear}
        className={cn(xsFlat, 'text-secondary hover:bg-hover hover:text-primary')}
      >
        {t('bar.clear')}
      </button>
    </div>
  );
}
