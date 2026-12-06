import { FolderOpen } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Checkbox } from '@/components/ui/Checkbox';
import { DatePicker } from '@/components/ui/DatePicker';
import { Spinner } from '@/components/ui/Spinner';
import { TextInput } from '@/components/ui/TextInput';
import { useBranchId } from '@/hooks/useBranchId';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import { useAssignGroups } from '@/hooks/useStudents';
import { cn } from '@/utils/cn';

import { Field, FormCard } from './FormCard';

const WEEKDAY_KEYS = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun' };

/**
 * "Guruhlarga tayinlash": guruhlarni qidirib belgilash. Har bir tanlangan guruh uchun —
 * o'quvchi keladigan kunlar (bo'sh qolsa guruh jadvali) va guruhga qo'shilish sanasi.
 * `value`: [{ id, name, days, customDays, enrolledDate }]
 */
export function GroupAssignCard({ value, onChange, errors, onRemove }) {
  const { t } = useTranslation(['student', 'common', 'group']);
  const branchId = useBranchId();
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search);
  const { data: groups = [], isLoading } = useAssignGroups(branchId, debounced, true);

  const selectedIds = value.map((g) => g.id);
  const dayShort = (day) => t(`group:attendance.weekdayShort.${WEEKDAY_KEYS[day]}`);

  const toggle = (group) => {
    if (selectedIds.includes(group.id)) {
      onChange(value.filter((g) => g.id !== group.id));
      return;
    }
    onChange([
      ...value,
      { id: group.id, name: group.name, days: group.days, customDays: [], enrolledDate: null },
    ]);
  };

  const update = (id, patch) => onChange(value.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  return (
    <FormCard
      icon={<FolderOpen size={16} aria-hidden="true" />}
      iconClass="text-text-brand"
      title={t('modify.form.assignToGroups')}
      onRemove={onRemove}
      removeLabel={t('common:close')}
    >
      <TextInput
        size="l"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t('modify.form.searchGroups')}
      />

      <div className="max-h-[300px] thin-scrollbar space-y-2 overflow-y-auto">
        {groups.map((group) => {
          const checked = selectedIds.includes(group.id);
          return (
            <div
              key={group.id}
              onClick={() => toggle(group)}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-all',
                checked
                  ? 'border-brand bg-selection'
                  : 'border-line bg-ctl hover:border-line-hover',
              )}
            >
              <span onClick={(event) => event.stopPropagation()}>
                <Checkbox
                  checked={checked}
                  onChange={() => toggle(group)}
                  aria-label={group.name}
                />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] leading-5 font-semibold">{group.name}</span>
                <span className="text-[11px] leading-4 text-secondary">
                  {[
                    group.course,
                    group.teacher,
                    group.days.map(dayShort).join(', '),
                    group.time,
                    group.room,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            </div>
          );
        })}
        {isLoading && (
          <div className="flex justify-center py-1 text-secondary">
            <Spinner />
          </div>
        )}
      </div>

      {value.map((group, index) => (
        <div key={group.id} className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <span className="text-[15px] leading-5 text-secondary">
              {t('modify.form.customDays.label', { group: group.name })}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {group.days.map((day) => {
                const on = group.customDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      update(group.id, {
                        customDays: on
                          ? group.customDays.filter((d) => d !== day)
                          : [...group.customDays, day].sort(),
                      })
                    }
                    className={cn(
                      'h-7 min-w-9 rounded-[10px] border px-2 text-[13px] font-semibold transition-colors',
                      on
                        ? 'border-brand bg-brand text-white'
                        : 'border-ctl-line bg-ctl text-primary hover:bg-ctl-hover',
                    )}
                  >
                    {t(`common:weekdayShort.${day}`)}
                  </button>
                );
              })}
            </div>
          </div>
          <Field
            label={t('modify.form.enrolledDate')}
            error={errors?.[index]?.enrolledDate && t(errors[index].enrolledDate.message)}
          >
            <DatePicker
              value={group.enrolledDate}
              onChange={(date) => update(group.id, { enrolledDate: date })}
              invalid={Boolean(errors?.[index]?.enrolledDate)}
              ariaLabel={t('modify.form.enrolledDate')}
            />
          </Field>
        </div>
      ))}
    </FormCard>
  );
}
