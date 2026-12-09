import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useDavomatBot,
  useDavomatDayOffs,
  useDavomatMutation,
  useDavomatPlaces,
  useDavomatSettings,
  useDavomatStatus,
  useDavomatWork,
} from '@/hooks/useDavomat';
import { davomatService } from '@/services/davomat.service';
import { cn } from '@/utils/cn';

import { PersonCell } from './parts';
import { errorText, td, th, weekdayLabel, WEEKDAYS } from './davomatUtils';

/** Hafta kunlarini tanlash (chiplar) */
function DayPicker({ value, onChange }) {
  const { t } = useTranslation('davomat');
  return (
    <div className="flex flex-wrap gap-1">
      {WEEKDAYS.map((day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day].sort())}
            className={cn(
              'h-8 min-w-10 rounded-lg border px-2 text-[13px] transition-colors',
              on ? 'border-brand bg-brand text-white' : 'border-line hover:bg-hover',
            )}
          >
            {weekdayLabel(t, day)}
          </button>
        );
      })}
    </div>
  );
}

const scheduleText = (t, row) =>
  row.days.length
    ? `${row.days.map((d) => weekdayLabel(t, d)).join(', ')} · ${row.start ?? '—'}–${row.end ?? '—'}`
    : t('work.noWorkDays');

/** Odamning ish vaqti oynasi (prod `ha`): usul, jadval, soat normasi va dam kunlari */
function WorkModal({ row, onClose }) {
  const { t } = useTranslation(['davomat', 'translation']);
  const save = useDavomatMutation(davomatService.saveWork);
  const { data: offs } = useDavomatDayOffs(row.person.user_id);
  const addOff = useDavomatMutation(davomatService.addDayOff);
  const removeOff = useDavomatMutation(davomatService.removeDayOff);
  const [form, setForm] = useState({
    mode: row.mode,
    own_schedule: row.own_schedule,
    days: row.days,
    start: row.start ?? '09:00',
    end: row.end ?? '18:00',
    hours_norm: row.hours_norm ?? 8,
  });
  const [offDate, setOffDate] = useState('');
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const teacher = row.person.kind === 'teacher';
  const modes = [
    ...(teacher ? [{ value: 'lessons', label: t('work.lessons') }] : []),
    { value: 'schedule', label: t('person.modeSchedule') },
    { value: 'free', label: t('person.modeFree') },
    { value: 'hours', label: t('person.modeHours') },
  ];
  const fail = (error) => toast.error(errorText(error));

  return (
    <FormModal
      size="l"
      title={t('work.editTitle', { name: row.person.name })}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('work.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={save.isPending}
            onClick={() =>
              save.mutate(
                {
                  userId: row.person.user_id,
                  ...form,
                  hours_norm: form.mode === 'hours' ? Number(form.hours_norm) : null,
                },
                { onSuccess: onClose, onError: fail },
              )
            }
          >
            {t('manual.save')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label={t('person.mode')}>
          <SegmentedControl
            className="w-full [&>button]:flex-1"
            value={form.mode}
            onChange={(value) => set('mode', value)}
            options={modes}
          />
          <span className="mt-1 text-[12px] text-secondary">
            {form.mode === 'lessons'
              ? t('person.teacherHint')
              : t(`person.mode${form.mode[0].toUpperCase()}${form.mode.slice(1)}Hint`)}
          </span>
        </FormField>
        {form.mode !== 'lessons' && (
          <>
            <FormField label={t('person.schedule')}>
              <SegmentedControl
                className="w-full [&>button]:flex-1"
                value={form.own_schedule ? 'own' : 'center'}
                onChange={(value) => set('own_schedule', value === 'own')}
                options={[
                  { value: 'center', label: t('person.centerSchedule') },
                  { value: 'own', label: t('person.ownSchedule') },
                ]}
              />
            </FormField>
            {form.own_schedule && (
              <>
                <DayPicker value={form.days} onChange={(value) => set('days', value)} />
                <div className="flex items-center gap-2">
                  <TextInput
                    size="l"
                    type="time"
                    value={form.start}
                    onChange={(e) => set('start', e.target.value)}
                  />
                  —
                  <TextInput
                    size="l"
                    type="time"
                    value={form.end}
                    onChange={(e) => set('end', e.target.value)}
                  />
                </div>
              </>
            )}
            {form.mode === 'hours' && (
              <FormField label={t('person.norm')}>
                <TextInput
                  size="l"
                  type="number"
                  min={1}
                  max={24}
                  value={form.hours_norm}
                  onChange={(e) => set('hours_norm', e.target.value)}
                />
              </FormField>
            )}
          </>
        )}
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <span className="text-[14px] font-semibold">{t('dayOff.listTitle')}</span>
          <span className="text-[12px] text-secondary">{t('dayOff.hint')}</span>
          <div className="flex items-center gap-2">
            <TextInput
              size="l"
              type="date"
              value={offDate}
              onChange={(e) => setOffDate(e.target.value)}
            />
            <Button
              size="l"
              disabled={!offDate}
              loading={addOff.isPending}
              onClick={() =>
                addOff.mutate(
                  { user_id: row.person.user_id, date: offDate },
                  {
                    onSuccess: () => {
                      setOffDate('');
                      toast.success(t('dayOff.added'));
                    },
                    onError: fail,
                  },
                )
              }
            >
              <Plus size={14} />
              {t('dayOff.add')}
            </Button>
          </div>
          {(offs?.data ?? []).length === 0 ? (
            <span className="text-[13px] text-secondary">{t('dayOff.empty')}</span>
          ) : (
            (offs?.data ?? []).map((off) => (
              <div key={off.id} className="flex items-center gap-2 text-[13px]">
                <span className="grow tabular-nums">{off.date.split('-').reverse().join('.')}</span>
                <Button
                  variant="flat-danger"
                  size="s"
                  iconOnly
                  aria-label={t('dayOff.cancel')}
                  onClick={() => removeOff.mutate(off.id, { onError: fail })}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    </FormModal>
  );
}

/** "Ish vaqti" tabi (prod `Ra`): markaz jadvali va har bir odamning usuli / jadvali */
export function WorkTab({ filter }) {
  const { t } = useTranslation('davomat');
  const { data, isLoading } = useDavomatWork(filter);
  const saveCenter = useDavomatMutation(davomatService.saveCenter);
  const [center, setCenter] = useState(null);
  const [editing, setEditing] = useState(null);
  const work = data?.data;
  if (work && !center) setCenter(work.center);
  if (isLoading && !work) return <Spinner className="m-auto block size-6" />;
  const centerCount =
    work?.rows.filter((row) => row.mode !== 'lessons' && !row.own_schedule).length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      {center && (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          <span className="text-[14px] font-semibold">{t('work.center')}</span>
          <span className="text-[12px] text-secondary">
            {t('work.centerHint', { n: centerCount })}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <DayPicker value={center.days} onChange={(days) => setCenter({ ...center, days })} />
            <div className="flex items-center gap-2">
              <TextInput
                size="l"
                type="time"
                value={center.start}
                onChange={(e) => setCenter({ ...center, start: e.target.value })}
              />
              —
              <TextInput
                size="l"
                type="time"
                value={center.end}
                onChange={(e) => setCenter({ ...center, end: e.target.value })}
              />
            </div>
            <Button
              variant="action"
              size="l"
              disabled={!center.days.length}
              loading={saveCenter.isPending}
              onClick={() =>
                saveCenter.mutate(
                  { center_days: center.days, center_start: center.start, center_end: center.end },
                  {
                    onError: (e) => toast.error(errorText(e)),
                    onSuccess: () => toast.success(t('manual.done')),
                  },
                )
              }
            >
              {t('manual.save')}
            </Button>
          </div>
        </div>
      )}
      <div className="flex items-center gap-2">
        <span className="text-[15px] font-semibold">
          {t('work.people', { n: work?.rows.length ?? 0 })}
        </span>
        <span className="text-[13px] text-secondary">{t('work.peopleHint')}</span>
      </div>
      {!work?.rows.length ? (
        <div className="py-10 text-center text-[13px] text-secondary">{t('work.empty')}</div>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {['colPerson', 'colBranch', 'colMode', 'colSchedule'].map((key) => (
                  <th key={key} className={th}>
                    {t(`work.${key}`)}
                  </th>
                ))}
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {work.rows.map((row) => (
                <tr
                  key={row.person.user_id}
                  onClick={() => setEditing(row)}
                  className="cursor-pointer hover:bg-row-hover"
                >
                  <td className={td}>
                    <PersonCell person={row.person} />
                  </td>
                  <td className={cn(td, 'text-secondary')}>{row.branch ?? '—'}</td>
                  <td className={td}>
                    {row.mode === 'lessons'
                      ? t('work.lessons')
                      : t(`person.mode${row.mode[0].toUpperCase()}${row.mode.slice(1)}`)}
                  </td>
                  <td className={cn(td, 'text-secondary')}>
                    {row.mode === 'lessons' ? (
                      t('work.teacherBefore', { m: work.teacher_before })
                    ) : (
                      <>
                        {scheduleText(t, row)}
                        {!row.own_schedule && (
                          <span className="ms-1.5 text-[11px] text-hint">
                            ({t('work.centerTag')})
                          </span>
                        )}
                        {row.mode === 'hours' && (
                          <span className="ms-1.5">
                            · {t('today.hours', { h: row.hours_norm ?? 8 })}
                          </span>
                        )}
                      </>
                    )}
                  </td>
                  <td className={cn(td, 'text-end')}>
                    <Pencil size={14} className="inline text-secondary" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <WorkModal row={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

const Rule = ({ title, hint, control }) => (
  <div className="flex items-start gap-4 border-b border-line py-3 last:border-b-0">
    <div className="flex min-w-0 grow flex-col gap-0.5">
      <span className="text-[14px]">{title}</span>
      {hint && <span className="text-[12px] text-secondary">{hint}</span>}
    </div>
    <div className="shrink-0">{control}</div>
  </div>
);

/** "Sozlamalar" tabi (prod `na`): markaz qoidalari, ish joylari, Davomat boti */
export function SettingsTab() {
  const { t } = useTranslation(['davomat', 'translation']);
  const { data } = useDavomatSettings();
  const { data: placesData } = useDavomatPlaces();
  const { data: botData } = useDavomatBot();
  const { data: status } = useDavomatStatus();
  const save = useDavomatMutation(davomatService.saveSettings);
  const addPlace = useDavomatMutation(davomatService.addPlace);
  const removePlace = useDavomatMutation(davomatService.removePlace);
  const connect = useDavomatMutation(davomatService.connectBot);
  const disconnect = useDavomatMutation(davomatService.disconnectBot);
  const [form, setForm] = useState(null);
  const [place, setPlace] = useState({ name: '', branch_id: '', lat: '', lng: '', radius: 150 });
  const [token, setToken] = useState('');
  const settings = data?.data;
  if (settings && !form) setForm(settings);
  if (!form) return <Spinner className="m-auto block size-6" />;
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const number = (key, min, max) => (
    <TextInput
      size="l"
      type="number"
      className="!w-24"
      min={min}
      max={max}
      value={form[key]}
      onChange={(e) => set(key, Math.max(min, Math.min(max, Number(e.target.value || min))))}
    />
  );
  const fail = (error) => toast.error(errorText(error));
  const bot = botData?.data;
  const places = placesData?.data ?? [];
  const branches = status?.data?.branches ?? [];

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="flex flex-col rounded-xl border border-line p-4">
        <span className="mb-1 text-[15px] font-semibold">{t('settings.rules')}</span>
        <Rule title={t('settings.teacherBefore')} control={number('teacher_before', 0, 180)} />
        <Rule title={t('settings.teacherGap')} control={number('teacher_gap', 15, 600)} />
        <Rule
          title={t('settings.teacherOut')}
          hint={
            form.teacher_out_required ? t('settings.teacherOutOn') : t('settings.teacherOutOff')
          }
          control={
            <Switch
              checked={form.teacher_out_required}
              onChange={(v) => set('teacher_out_required', v)}
            />
          }
        />
        <Rule
          title={t('settings.teacherEmpty')}
          hint={
            form.teacher_empty_groups ? t('settings.teacherEmptyOn') : t('settings.teacherEmptyOff')
          }
          control={
            <Switch
              checked={form.teacher_empty_groups}
              onChange={(v) => set('teacher_empty_groups', v)}
            />
          }
        />
        <Rule
          title={t('settings.lateGrace')}
          hint={t('settings.lateGraceHint')}
          control={number('late_grace', 0, 120)}
        />
        <div className="flex justify-end pt-3">
          <Button
            variant="action"
            size="l"
            disabled={JSON.stringify(form) === JSON.stringify(settings)}
            loading={save.isPending}
            onClick={() =>
              save.mutate(form, { onError: fail, onSuccess: () => toast.success(t('manual.done')) })
            }
          >
            {t('manual.save')}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
          <span className="text-[15px] font-semibold">{t('bot.title')}</span>
          <span className="text-[12px] text-secondary">{t('bot.desc')}</span>
          {bot?.connected ? (
            <div className="flex items-center gap-2">
              <span className="grow text-[13px] font-semibold text-text-positive">
                {t('bot.connected', { u: bot.username })}
              </span>
              <Button
                variant="outlined-danger"
                size="l"
                loading={disconnect.isPending}
                onClick={() => disconnect.mutate(undefined, { onError: fail })}
              >
                {t('bot.disconnect')}
              </Button>
            </div>
          ) : (
            <>
              <span className="text-[12px] whitespace-pre-line">{t('bot.steps')}</span>
              <div className="flex items-center gap-2">
                <TextInput
                  size="l"
                  value={token}
                  placeholder={t('bot.token')}
                  onChange={(e) => setToken(e.target.value)}
                />
                <Button
                  variant="action"
                  size="l"
                  disabled={!token.trim()}
                  loading={connect.isPending}
                  onClick={() =>
                    connect.mutate(token.trim(), { onError: fail, onSuccess: () => setToken('') })
                  }
                >
                  {t('bot.connect')}
                </Button>
              </div>
            </>
          )}
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
          <span className="text-[15px] font-semibold">{t('person.places')}</span>
          {places.length === 0 && (
            <span className="text-[13px] text-secondary">{t('person.placesNone')}</span>
          )}
          {places.map((item) => (
            <div key={item.id} className="flex items-center gap-2 text-[13px]">
              <span className="grow">
                <b>{item.name}</b>
                <span className="ms-1.5 text-secondary">
                  {item.branch_name ? `${item.branch_name} · ` : ''}
                  {item.lat.toFixed(5)}, {item.lng.toFixed(5)} · {item.radius} m
                </span>
              </span>
              <Button
                variant="flat-danger"
                size="s"
                iconOnly
                aria-label={t('dayOff.cancel')}
                onClick={() => removePlace.mutate(item.id, { onError: fail })}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
          <span className="pt-2 text-[13px] font-semibold">{t('person.placesAddTitle')}</span>
          <div className="grid grid-cols-2 gap-2">
            <TextInput
              size="l"
              value={place.name}
              placeholder={t('person.placesName')}
              onChange={(e) => setPlace({ ...place, name: e.target.value })}
            />
            <Select
              value={place.branch_id}
              placeholder={t('person.placesBranch')}
              onChange={(value) => setPlace({ ...place, branch_id: value ?? '' })}
              options={branches.map((b) => ({ value: b.id, label: b.name }))}
            />
            <TextInput
              size="l"
              value={place.lat}
              placeholder="Latitude"
              onChange={(e) => setPlace({ ...place, lat: e.target.value })}
            />
            <TextInput
              size="l"
              value={place.lng}
              placeholder="Longitude"
              onChange={(e) => setPlace({ ...place, lng: e.target.value })}
            />
            <TextInput
              size="l"
              type="number"
              value={place.radius}
              placeholder={t('person.placesRadius')}
              onChange={(e) => setPlace({ ...place, radius: e.target.value })}
            />
            <Button
              variant="action"
              size="l"
              disabled={!place.name.trim() || !place.lat || !place.lng}
              loading={addPlace.isPending}
              onClick={() =>
                addPlace.mutate(
                  { ...place, branch_id: place.branch_id || null },
                  {
                    onError: fail,
                    onSuccess: () => {
                      setPlace({ name: '', branch_id: '', lat: '', lng: '', radius: 150 });
                      toast.success(t('person.placesSaved'));
                    },
                  },
                )
              }
            >
              <Plus size={14} />
              {t('person.placesAdd')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
