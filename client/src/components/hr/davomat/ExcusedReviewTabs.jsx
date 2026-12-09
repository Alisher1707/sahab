import { Check, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DateRangeSwitcher } from '@/components/ui/DateRangeSwitcher';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useDavomatMutation,
  useDavomatPeople,
  useDavomatReview,
  useDavomatShifts,
} from '@/hooks/useDavomat';
import { useToday } from '@/hooks/useToday';
import { davomatService } from '@/services/davomat.service';
import { cn } from '@/utils/cn';
import { parseIsoDate, toIsoDate } from '@/utils/date';

import { PersonCell } from './parts';
import { errorText, td, th, timeOf } from './davomatUtils';

const fmt = (iso) => iso.split('-').reverse().join('.');

/** Bir kunga ish vaqtini o'zgartirish (uzrli kechikish) oynasi */
function ShiftModal({ onClose }) {
  const { t } = useTranslation(['davomat', 'translation']);
  const { data } = useDavomatPeople();
  const create = useDavomatMutation(davomatService.createShift);
  const today = useToday();
  const [form, setForm] = useState({
    user_id: '',
    date: toIsoDate(today),
    start: '',
    reason: '',
  });
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <FormModal
      title={t('translation:davomatPage.shiftTitle')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('work.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={!form.user_id || !form.start}
            loading={create.isPending}
            onClick={() =>
              create.mutate(form, {
                onSuccess: onClose,
                onError: (error) => toast.error(errorText(error)),
              })
            }
          >
            {t('manual.save')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label={t('excused.colPerson')}>
          <Select
            value={form.user_id}
            onChange={(value) => set('user_id', value)}
            options={(data?.data ?? []).map((p) => ({ value: p.user_id, label: p.name }))}
          />
        </FormField>
        <FormField label={t('excused.colDate')}>
          <TextInput
            size="l"
            type="date"
            value={form.date}
            onChange={(e) => set('date', e.target.value)}
          />
        </FormField>
        <FormField label={t('translation:davomatPage.newStart')}>
          <TextInput
            size="l"
            type="time"
            value={form.start}
            onChange={(e) => set('start', e.target.value)}
          />
        </FormField>
        <FormField label={t('excused.colReason')}>
          <TextInput size="l" value={form.reason} onChange={(e) => set('reason', e.target.value)} />
        </FormField>
      </div>
    </FormModal>
  );
}

/** "Uzrli kechikishlar" tabi (prod `Ot`): bir kunga ish vaqti o'zgartirilgan kunlar */
export function ExcusedTab({ filter, from, to, onRange }) {
  const { t } = useTranslation(['davomat', 'translation']);
  const { data, isLoading } = useDavomatShifts({ ...filter, date_from: from, date_to: to });
  const remove = useDavomatMutation(davomatService.removeShift);
  const [adding, setAdding] = useState(false);
  const list = data?.data;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <DateRangeSwitcher
          value={{ from: parseIsoDate(from), to: parseIsoDate(to) }}
          onChange={(range) => onRange(toIsoDate(range.from), toIsoDate(range.to))}
        />
        <span className="text-[13px] text-secondary">{t('excused.hint')}</span>
        <Button className="ms-auto" variant="action" size="l" onClick={() => setAdding(true)}>
          <Plus size={14} />
          {t('translation:davomatPage.shiftAdd')}
        </Button>
      </div>
      {isLoading && !list ? (
        <Spinner className="m-auto block size-6" />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              ['total', list?.total ?? 0],
              ['minutes', t('units.min', { n: list?.minutes ?? 0 })],
              ['people', list?.people ?? 0],
            ].map(([key, value]) => (
              <div
                key={key}
                className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2.5"
              >
                <span className="text-[13px] text-secondary">{t(`excused.${key}`)}</span>
                <span className="text-2xl leading-[30px] font-semibold tabular-nums">{value}</span>
              </div>
            ))}
          </div>
          {!list?.items.length ? (
            <div className="py-10 text-center text-[13px] text-secondary">{t('excused.empty')}</div>
          ) : (
            <div className="thin-scrollbar overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {[
                      'colDate',
                      'colPerson',
                      'colTime',
                      'colArrived',
                      'colWouldBe',
                      'colReason',
                      'colGranted',
                    ].map((key) => (
                      <th key={key} className={th}>
                        {t(`excused.${key}`)}
                      </th>
                    ))}
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {list.items.map((item) => (
                    <tr key={item.id} className="hover:bg-row-hover">
                      <td className={cn(td, 'tabular-nums')}>{fmt(item.date)}</td>
                      <td className={td}>
                        <PersonCell person={item.person} />
                      </td>
                      <td className={cn(td, 'tabular-nums')}>
                        {item.old_start ?? '—'} → <b>{item.new_start}</b>
                      </td>
                      <td className={cn(td, 'tabular-nums')}>{item.arrived ?? '—'}</td>
                      <td className={cn(td, 'text-text-warning tabular-nums')}>
                        {item.would_be_late ? t('units.min', { n: item.would_be_late }) : '—'}
                      </td>
                      <td className={cn(td, 'text-secondary')}>{item.reason || '—'}</td>
                      <td className={cn(td, 'text-secondary')}>
                        {item.granted_by ?? t('excused.selfOnly')}
                      </td>
                      <td className={cn(td, 'text-end')}>
                        <Button
                          variant="flat-danger"
                          size="s"
                          iconOnly
                          aria-label={t('dayOff.cancel')}
                          title={t('dayOff.cancel')}
                          onClick={() =>
                            remove.mutate(item.id, { onError: (e) => toast.error(errorText(e)) })
                          }
                        >
                          <Trash2 size={14} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {adding && <ShiftModal onClose={() => setAdding(false)} />}
    </div>
  );
}

/** "Tekshiruv" tabi (prod `Wt`): shubhali belgilar navbati — tasdiqlash yoki rad etish */
export function ReviewTab() {
  const { t } = useTranslation('davomat');
  const { data, isLoading } = useDavomatReview();
  const decide = useDavomatMutation(davomatService.decidePunch);
  const [notes, setNotes] = useState({});
  const items = data?.data ?? [];
  if (isLoading && !data) return <Spinner className="m-auto block size-6" />;
  if (!items.length)
    return <div className="py-10 text-center text-[13px] text-secondary">{t('review.empty')}</div>;
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[14px] font-semibold">
        {t('review.queue')} · {items.length}
      </span>
      {items.map((item) => (
        <div
          key={item.id}
          className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3"
        >
          <div className="flex min-w-[220px] grow flex-col gap-0.5">
            {item.person && <PersonCell person={item.person} />}
            <span className="text-[12px] text-secondary">
              {t('review.punch')} · {fmt(item.date)} {timeOf(item.at)} ·{' '}
              {item.kind === 'in' ? t('manual.in') : t('manual.out')}
            </span>
          </div>
          <span className="w-[260px]">
            <TextInput
              size="l"
              value={notes[item.id] ?? ''}
              placeholder={t('review.notePlaceholder')}
              onChange={(event) =>
                setNotes((current) => ({ ...current, [item.id]: event.target.value }))
              }
            />
          </span>
          <Button
            variant="action"
            size="l"
            onClick={() =>
              decide.mutate(
                { id: item.id, action: 'approve', note: notes[item.id] ?? '' },
                { onError: (e) => toast.error(errorText(e)) },
              )
            }
          >
            <Check size={14} />
            {t('review.approve')}
          </Button>
          <Button
            variant="outlined-danger"
            size="l"
            onClick={() => {
              if (!(notes[item.id] ?? '').trim()) {
                toast.error(t('review.noteRequired'));
                return;
              }
              decide.mutate(
                { id: item.id, action: 'reject', note: notes[item.id] },
                { onError: (e) => toast.error(errorText(e)) },
              );
            }}
          >
            <X size={14} />
            {t('review.reject')}
          </Button>
        </div>
      ))}
    </div>
  );
}
