import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormModal } from '@/components/ui/FormModal';
import { toast } from '@/components/ui/toast';
import { useMergeStudents } from '@/hooks/useStudents';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

const FIELDS = ['full_name', 'phone_number', 'gender', 'photo'];
const ACTIVE = new Set(['trial', 'studying', 'frozen']);

/** Tanlangan belgisi (prod: ichida nuqtali aylana) */
function RadioDot({ on }) {
  return (
    <span
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
        on ? 'border-brand' : 'border-line-hover',
      )}
    >
      {on && <span className="size-2 rounded-full bg-brand" />}
    </span>
  );
}

/**
 * O'quvchilarni birlashtirish (prod merge): 1) asosiy o'quvchi, 2) har maydon qaysi
 * o'quvchidan olinishi, 3) ikkilamchilarning guruhlari qanday ko'chirilishi.
 * students — API obyektlari (groups_data bilan).
 */
export function MergeStudentsModal({ students, onClose, onDone }) {
  const { t } = useTranslation(['student', 'common']);
  const m = (key, params) => t(`merge.${key}`, params);
  const merge = useMergeStudents();
  const [primaryId, setPrimaryId] = useState(null);
  const [fields, setFields] = useState({});
  const [mode, setMode] = useState('all');
  const [groupIds, setGroupIds] = useState([]);
  const [confirm, setConfirm] = useState(false);

  const active = (s) => (s.groups_data ?? []).filter((g) => ACTIVE.has(g.status));
  const primary = students.find((s) => s.id === primaryId) ?? null;
  const secondaries = students.filter((s) => s.id !== primaryId);
  const secondaryGroups = secondaries.flatMap((s) =>
    active(s).map((g) => ({ ...g, studentId: s.id, studentName: s.full_name })),
  );
  const primaryGroups = new Set(primary ? active(primary).map((g) => g.group) : []);

  const choosePrimary = (id) => {
    setPrimaryId(id);
    setFields(Object.fromEntries(FIELDS.map((field) => [field, id])));
  };

  const value = (s, field) =>
    field === 'gender'
      ? s.gender
        ? t(s.gender === 'male' ? 'modify.form.male' : 'modify.form.female')
        : '—'
      : field === 'photo'
        ? m(s.photo ? 'photoExists' : 'noPhoto')
        : field === 'phone_number'
          ? formatPhone(s.phone_number)
          : s[field];

  const submit = () =>
    merge.mutate(
      {
        student_ids: students.map((s) => s.id),
        primary_student_id: primaryId,
        selected_fields: fields,
        groups_mode: mode,
        group_ids: mode === 'selected' ? groupIds : [],
      },
      {
        onSuccess: (data) => {
          toast.success(data?.message ?? m('success'));
          setConfirm(false);
          onDone?.();
          onClose();
        },
        onError: (error) => {
          setConfirm(false);
          toast.error(getErrorMessage(error, m('error')));
        },
      },
    );

  const columns = { gridTemplateColumns: `repeat(${students.length}, minmax(0, 1fr))` };
  const table = { gridTemplateColumns: `140px repeat(${students.length}, minmax(0, 1fr))` };

  return (
    <FormModal
      onClose={onClose}
      size="l"
      title={m('title')}
      footer={
        <div className="flex gap-2">
          <Button size="l" onClick={onClose}>
            {t('addToGroup.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            className="flex-1"
            disabled={!primary}
            loading={merge.isPending}
            onClick={() => setConfirm(true)}
          >
            {m('merge')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <p className="m-0 text-[13px] font-semibold text-secondary">{m('step1Hint')}</p>
          <div className="grid gap-3" style={columns}>
            {students.map((s) => {
              const on = s.id === primaryId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => choosePrimary(s.id)}
                  className={cn(
                    'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 p-4 text-center transition-all',
                    on ? 'border-brand bg-selection' : 'border-line hover:border-line-hover',
                  )}
                >
                  <span className="relative">
                    <Avatar name={s.full_name} src={s.photo} size="l" />
                    {on && (
                      <span className="absolute -end-1 -top-1 flex size-5 items-center justify-center rounded-full bg-brand">
                        <Check size={12} className="text-white" aria-hidden="true" />
                      </span>
                    )}
                  </span>
                  <span className="flex w-full min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[13px] font-semibold">{s.full_name}</span>
                    <span className="truncate text-xs text-secondary">
                      {formatPhone(s.phone_number)}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center justify-center gap-2 text-xs">
                      <span className={s.balance >= 0 ? 'text-text-positive' : 'text-text-danger'}>
                        {s.balance < 0 ? '−' : '+'}
                        {formatNumber(Math.abs(s.balance))}
                      </span>
                      <span className="text-secondary">
                        {active(s).length} {m('activeGroupsShort')}
                      </span>
                    </span>
                  </span>
                  {on && (
                    <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-medium text-white">
                      {m('primaryLabel')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {primary && (
          <section className="flex flex-col gap-2">
            <p className="m-0 text-[13px] font-semibold text-secondary">{m('step2Hint')}</p>
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="grid border-b border-line bg-inset" style={table}>
                <div className="px-3 py-2.5 text-xs text-secondary">{m('fieldLabel')}</div>
                {students.map((s) => (
                  <div
                    key={s.id}
                    className={cn(
                      'truncate border-s border-line px-3 py-2.5 text-xs',
                      s.id === primaryId && 'font-semibold text-text-brand',
                    )}
                  >
                    {s.full_name}
                    {s.id === primaryId && ` (${m('primary')})`}
                  </div>
                ))}
              </div>
              {FIELDS.map((field, index) => (
                <div
                  key={field}
                  className={cn('grid', index < FIELDS.length - 1 && 'border-b border-line')}
                  style={table}
                >
                  <div className="flex items-center px-3 py-3 text-xs text-secondary">
                    {m(`fields.${field}`)}
                  </div>
                  {students.map((s) => {
                    const on = fields[field] === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setFields((prev) => ({ ...prev, [field]: s.id }))}
                        className={cn(
                          'flex cursor-pointer items-center gap-2 border-s border-line px-3 py-3 text-start text-xs transition-colors',
                          on ? 'bg-selection' : 'hover:bg-hover',
                        )}
                      >
                        <RadioDot on={on} />
                        {field === 'photo' && <Avatar name={s.full_name} src={s.photo} size="s" />}
                        <span className="truncate">{value(s, field)}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        )}

        {primary && (
          <section className="flex flex-col gap-3">
            <p className="m-0 text-[13px] font-semibold text-secondary">{m('step3Hint')}</p>
            <div className="flex gap-3 max-sm:flex-col">
              {['all', 'selected'].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMode(item)}
                  className={cn(
                    'flex flex-1 items-start gap-3 rounded-xl border p-3 text-start transition-all',
                    mode === item
                      ? 'border-brand bg-selection'
                      : 'border-line hover:border-line-hover',
                  )}
                >
                  <span className="mt-0.5">
                    <RadioDot on={mode === item} />
                  </span>
                  <span className="flex flex-col">
                    <span className="text-[13px]">{m(`groupsMode.${item}`)}</span>
                    <span className="text-xs text-secondary">{m(`groupsMode.${item}Desc`)}</span>
                  </span>
                </button>
              ))}
            </div>
            {secondaryGroups.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-line">
                {secondaryGroups.map((g, index) => {
                  const member = primaryGroups.has(g.group);
                  const on = mode === 'all' || groupIds.includes(g.group);
                  return (
                    <div
                      key={`${g.group}-${g.studentId}`}
                      className={cn(
                        'flex items-center gap-3 px-4 py-2.5',
                        index < secondaryGroups.length - 1 && 'border-b border-line',
                        member && 'opacity-50',
                      )}
                    >
                      <Checkbox
                        checked={on && !member}
                        disabled={member || mode === 'all'}
                        onChange={() =>
                          setGroupIds((ids) =>
                            ids.includes(g.group)
                              ? ids.filter((id) => id !== g.group)
                              : [...ids, g.group],
                          )
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px]">{g.group_name}</div>
                        <div className="text-xs text-secondary">{g.course?.name}</div>
                      </div>
                      <div className="shrink-0 text-end text-xs">
                        <div className="text-secondary">{g.studentName}</div>
                        {member && <div className="text-text-warning">{m('alreadyMember')}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      <ConfirmDialog
        open={confirm}
        title={m('confirm.title')}
        message={`${secondaries.length} ${m('confirm.body2')} ${primary?.full_name ?? ''}${m('confirm.body3')} ${m('confirm.warning')}`}
        confirmText={m('confirm.submit')}
        loading={merge.isPending}
        onConfirm={submit}
        onClose={() => setConfirm(false)}
      />
    </FormModal>
  );
}
