import { Calendar, ChevronUp, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { CalendarMonth } from '@/components/ui/CalendarMonth';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { isSameDay, toIsoDate, toYearMonth } from '@/utils/date';
import { parseIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import { pill, pillIdle, pillOn, roundInput } from './styles';

const SEARCH_THRESHOLD = 8;

function ModeSwitch({ modes, value, onChange }) {
  return (
    <div className="flex items-center gap-0.5 rounded-full bg-generic p-0.5">
      {modes.map((mode) => (
        <button
          key={mode.value}
          type="button"
          onClick={() => onChange(mode.value)}
          className={cn(
            'h-5 rounded-full px-1.5 text-[11px] leading-4 font-medium whitespace-nowrap transition-colors',
            value === mode.value
              ? 'bg-generic-hover text-primary'
              : 'text-secondary hover:text-primary',
          )}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}

function OptionBox({ checked }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
        checked ? 'border-brand bg-brand text-white' : 'border-line-hover',
      )}
    >
      {checked && (
        <svg
          viewBox="0 0 12 12"
          className="size-2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M2.5 6.2 5 8.5l4.5-5" />
        </svg>
      )}
    </span>
  );
}

function OptionRow({ label, count, checked, onToggle, muted }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-7 w-full items-center gap-2 rounded-md px-1.5 text-start text-[13px] hover:bg-simple-hover"
    >
      <OptionBox checked={checked} />
      <span className={cn('min-w-0 flex-1 truncate', muted ? 'text-secondary' : 'font-medium')}>
        {label}
      </span>
      {count !== undefined && (
        <span className="shrink-0 text-secondary tabular-nums">{formatNumber(count)}</span>
      )}
    </button>
  );
}

function Footer({ selected, total, onDone }) {
  const { t } = useTranslation('filters');
  return (
    <div className="mt-1 flex items-center gap-2 border-t border-line px-1 pt-2">
      <span className="flex-1 truncate text-[11px] text-secondary">
        {selected !== undefined && `${t('editor.selected', { count: selected })} · `}
        {t('editor.result', { n: formatNumber(total ?? 0) })}
      </span>
      <Button variant="action" size="s" onClick={onDone}>
        {t('panel.done')}
      </Button>
    </div>
  );
}

function PresencePills({ op, onChange }) {
  const { t } = useTranslation('filters');
  return (
    <div className="flex flex-wrap gap-1">
      {['empty', 'not_empty'].map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(op === mode ? null : mode, null)}
          className={cn(pill, op === mode ? pillOn : pillIdle)}
        >
          {t(`editor.mode.${mode}`)}
        </button>
      ))}
    </div>
  );
}

/* ---------- Tanlov / bog'liq ro'yxat ---------- */

function ChoiceEditor({ field, rule, counts, total, onChange, onDone }) {
  const { t } = useTranslation('filters');
  const [search, setSearch] = useState('');
  const mode = rule?.op === 'not_in' ? 'not_in' : 'in';
  const selected = rule && (rule.op === 'in' || rule.op === 'not_in') ? rule.value.map(String) : [];
  const options = field.options ?? [];
  const needle = search.trim().toLowerCase();
  const visible = needle
    ? options.filter((option) => option.label.toLowerCase().includes(needle))
    : options;

  const toggle = (value) => {
    const next = selected.includes(value)
      ? selected.filter((v) => v !== value)
      : [...selected, value];
    onChange(next.length ? mode : null, next);
  };

  const allChecked = visible.length > 0 && visible.every((o) => selected.includes(String(o.value)));

  return (
    <>
      <div className="flex flex-col gap-0.5">
        <OptionRow
          label={t('editor.mode.empty')}
          checked={rule?.op === 'empty'}
          muted
          onToggle={() => onChange(rule?.op === 'empty' ? null : 'empty', null)}
        />
      </div>
      <div className="my-1 border-t border-line" />
      {options.length > SEARCH_THRESHOLD && (
        <label className="mb-1 flex items-center gap-1.5 px-1">
          <Search size={13} className="text-secondary" aria-hidden="true" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('editor.search')}
            className="h-6 min-w-0 flex-1 bg-transparent text-[12px] text-primary outline-none placeholder:text-secondary"
          />
        </label>
      )}
      <div className="max-h-[260px] thin-scrollbar overflow-y-auto">
        {visible.length === 0 ? (
          <p className="px-1.5 py-2 text-[12px] text-secondary">{t('editor.noValues')}</p>
        ) : (
          <>
            <OptionRow
              label={needle ? t('editor.selectFound') : t('editor.selectAll')}
              count={visible.length}
              muted
              checked={allChecked}
              onToggle={() => {
                const ids = visible.map((o) => String(o.value));
                const next = allChecked
                  ? selected.filter((v) => !ids.includes(v))
                  : [...new Set([...selected, ...ids])];
                onChange(next.length ? mode : null, next);
              }}
            />
            {visible.map((option) => (
              <OptionRow
                key={option.value}
                label={option.label}
                count={counts?.[String(option.value)] ?? 0}
                checked={selected.includes(String(option.value))}
                onToggle={() => toggle(String(option.value))}
              />
            ))}
          </>
        )}
      </div>
      <Footer selected={selected.length} total={total} onDone={onDone} />
    </>
  );
}

/* ---------- Son / summa ---------- */

const NUM_MODES = ['gte', 'lte', 'between', 'eq'];

function NumberEditor({ field, rule, total, onChange, onDone }) {
  const { t } = useTranslation('filters');
  const initialMode = NUM_MODES.includes(rule?.op) ? rule.op : 'gte';
  const [mode, setMode] = useState(initialMode);
  const initial = rule?.op === 'between' ? rule.value : [rule?.value ?? '', ''];
  const [from, setFrom] = useState(initial[0] ?? '');
  const [to, setTo] = useState(initial[1] ?? '');

  const parse = (v) => (v === '' || v === null ? null : Number(String(v).replace(/\s/g, '')));

  const apply = (nextMode = mode, a = from, b = to) => {
    if (nextMode === 'between') {
      const range = [parse(a), parse(b)];
      onChange(range.some((v) => v !== null) ? 'between' : null, range);
    } else {
      const n = parse(a);
      onChange(n === null || Number.isNaN(n) ? null : nextMode, n);
    }
  };

  const onKey = (event) => {
    if (event.key === 'Enter') apply();
  };

  return (
    <>
      <div className="flex flex-wrap gap-1">
        {NUM_MODES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              apply(m);
            }}
            className={cn(pill, mode === m ? pillOn : pillIdle)}
          >
            {t(`editor.num.${m}`)}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        <input
          inputMode="numeric"
          value={from}
          autoFocus
          onChange={(event) => setFrom(event.target.value)}
          onBlur={() => apply()}
          onKeyDown={onKey}
          placeholder={mode === 'between' ? t('editor.from') : '0'}
          className={roundInput}
        />
        {mode === 'between' && (
          <>
            <span className="text-secondary">—</span>
            <input
              inputMode="numeric"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              onBlur={() => apply()}
              onKeyDown={onKey}
              placeholder={t('editor.to')}
              className={roundInput}
            />
          </>
        )}
      </div>
      {field.quick?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {field.quick.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setFrom(String(n));
                apply(mode === 'between' ? 'gte' : mode, String(n));
                if (mode === 'between') setMode('gte');
              }}
              className={cn(pill, rule?.value === n ? pillOn : pillIdle)}
            >
              {field.type === 'money' ? formatNumber(n) : n}
            </button>
          ))}
        </div>
      )}
      <div className="mt-2">
        <PresencePills op={rule?.op} onChange={onChange} />
      </div>
      <Footer total={total} onDone={onDone} />
    </>
  );
}

/* ---------- Matn ---------- */

const TEXT_MODES = ['contains', 'not_contains', 'eq', 'starts_with'];

function TextEditor({ rule, total, onChange, onDone }) {
  const { t } = useTranslation('filters');
  const [mode, setMode] = useState(TEXT_MODES.includes(rule?.op) ? rule.op : 'contains');
  const [text, setText] = useState(TEXT_MODES.includes(rule?.op) ? rule.value : '');

  const apply = (nextMode = mode, value = text) =>
    onChange(value.trim() ? nextMode : null, value.trim());

  return (
    <>
      <div className="flex flex-wrap gap-1">
        {TEXT_MODES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              if (text.trim()) apply(m);
            }}
            className={cn(pill, mode === m ? pillOn : pillIdle)}
          >
            {t(`editor.text.${m}`)}
          </button>
        ))}
      </div>
      <input
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => apply()}
        onKeyDown={(event) => event.key === 'Enter' && apply()}
        placeholder={t('editor.textPlaceholder')}
        className={cn(roundInput, 'mt-2')}
      />
      <div className="mt-2">
        <PresencePills op={rule?.op} onChange={onChange} />
      </div>
      <Footer total={total} onDone={onDone} />
    </>
  );
}

/* ---------- Sana ---------- */

function DateEditor({ field, rule, onChange }) {
  const { t } = useTranslation('filters');
  const today = useToday();
  const range = rule?.op === 'between' ? rule.value.map(parseIsoDate) : null;
  const [calendarOpen, setCalendarOpen] = useState(rule?.op === 'between');
  const [view, setView] = useState(toYearMonth(range?.[1] ?? today));
  const [draftFrom, setDraftFrom] = useState(null);

  const pick = (day) => {
    if (!draftFrom) {
      setDraftFrom(day);
      return;
    }
    const [a, b] = day < draftFrom ? [day, draftFrom] : [draftFrom, day];
    setDraftFrom(null);
    onChange('between', [toIsoDate(a), toIsoDate(b)]);
  };

  const from = draftFrom ?? range?.[0];
  const to = draftFrom ? null : range?.[1];
  const rangeText = range
    ? `${rule.value[0].split('-').reverse().join('.')} — ${rule.value[1].split('-').reverse().join('.')}`
    : t('row.range').replace('…', '');

  return (
    <>
      <div className="flex flex-wrap gap-1">
        {(field.periods ?? []).map((period) => {
          const on = rule?.op === 'period' && rule.value === period.key;
          return (
            <button
              key={period.key}
              type="button"
              onClick={() => onChange(on ? null : 'period', period.key)}
              className={cn(pill, on ? pillOn : pillIdle)}
            >
              {period.label}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setCalendarOpen((v) => !v)}
        className={cn(
          roundInput,
          'mt-2 flex w-[230px] items-center gap-2 text-start',
          range && 'border-line-brand',
        )}
      >
        <Calendar size={13} className="shrink-0 text-secondary" aria-hidden="true" />
        <span className={cn('truncate', !range && 'text-secondary')}>{rangeText}</span>
      </button>
      {calendarOpen && (
        <div className="mt-2 w-[240px] rounded-xl border border-line p-2">
          <CalendarMonth
            view={view}
            onViewChange={setView}
            onPick={pick}
            today={today}
            isSelected={(day) => isSameDay(day, from) || isSameDay(day, to)}
            isInRange={(day) => Boolean(from && to) && day > from && day < to}
          />
        </div>
      )}
      <div className="mt-2">
        <PresencePills op={rule?.op} onChange={onChange} />
      </div>
      <p className="mt-2 text-[11px] leading-[14px] text-secondary">{t('editor.periodHint')}</p>
    </>
  );
}

/**
 * Bitta maydon tahrirlagichi (prod `We`): sarlavha + rejim, keyin turga mos tahrirlagich.
 * onChange(op, value) — op === null bo'lsa shart olib tashlanadi.
 */
export function FieldEditor({ field, rule, counts, total, onChange, onClose }) {
  const { t } = useTranslation('filters');
  const choice = field.type === 'choice' || field.type === 'relation';
  const mode = rule?.op === 'not_in' ? 'not_in' : 'in';
  const selected = useMemo(
    () => (rule && (rule.op === 'in' || rule.op === 'not_in') ? rule.value : []),
    [rule],
  );

  return (
    <div data-filter-editor className="flex flex-col p-2.5">
      <div className="mb-2 flex items-center gap-2 px-1">
        <span className="min-w-0 truncate text-[13px] leading-5 font-semibold">{field.label}</span>
        {choice && (
          <ModeSwitch
            value={mode}
            onChange={(next) => selected.length && onChange(next, selected)}
            modes={[
              { value: 'in', label: t('editor.mode.in') },
              { value: 'not_in', label: t('editor.mode.not_in') },
            ]}
          />
        )}
        <span className="flex-1" />
        <Button
          variant="flat"
          size="s"
          iconOnly
          aria-label={t('editor.collapse')}
          onClick={onClose}
        >
          <ChevronUp size={14} />
        </Button>
      </div>
      {field.hint && (
        <p className="mb-2 px-1 text-[11px] leading-[14px] text-secondary">{field.hint}</p>
      )}
      {choice && (
        <ChoiceEditor
          field={field}
          rule={rule}
          counts={counts}
          total={total}
          onChange={onChange}
          onDone={onClose}
        />
      )}
      {(field.type === 'number' || field.type === 'money') && (
        <NumberEditor
          field={field}
          rule={rule}
          total={total}
          onChange={onChange}
          onDone={onClose}
        />
      )}
      {field.type === 'text' && (
        <TextEditor rule={rule} total={total} onChange={onChange} onDone={onClose} />
      )}
      {field.type === 'date' && <DateEditor field={field} rule={rule} onChange={onChange} />}
    </div>
  );
}
