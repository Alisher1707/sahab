import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useDavomatMutation, useDavomatPeople } from '@/hooks/useDavomat';
import { davomatService } from '@/services/davomat.service';

import { errorText } from './davomatUtils';

const pad = (n) => String(n).padStart(2, '0');
const nowTime = () => {
  const now = new Date();
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

/** Qo'lda belgilash (prod `oa`): xodim, belgi (keldi / ketdi), vaqt va sabab */
export function ManualModal({ userId, onClose }) {
  const { t } = useTranslation('davomat');
  const { data } = useDavomatPeople();
  const save = useDavomatMutation(davomatService.manual);
  const [form, setForm] = useState({
    user_id: userId ?? '',
    kind: 'in',
    time: nowTime(),
    note: '',
  });
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const people = data?.data ?? [];

  return (
    <FormModal
      title={t('manual.title')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('work.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={!form.user_id || !/^\d{1,2}:\d{2}$/.test(form.time)}
            loading={save.isPending}
            onClick={() =>
              save.mutate(form, {
                onSuccess: () => {
                  toast.success(t('manual.done'));
                  onClose();
                },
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
        <FormField label={t('manual.who')}>
          <Select
            value={form.user_id}
            onChange={(value) => set('user_id', value)}
            options={people.map((person) => ({ value: person.user_id, label: person.name }))}
          />
        </FormField>
        <FormField label={t('manual.kind')}>
          <SegmentedControl
            className="w-full [&>button]:flex-1"
            value={form.kind}
            onChange={(value) => set('kind', value)}
            options={[
              { value: 'in', label: t('manual.in') },
              { value: 'out', label: t('manual.out') },
            ]}
          />
        </FormField>
        <FormField label={t('manual.time')}>
          <TextInput
            size="l"
            type="time"
            value={form.time}
            onChange={(event) => set('time', event.target.value)}
          />
        </FormField>
        <FormField label={t('manual.note')}>
          <TextInput
            size="l"
            value={form.note}
            placeholder={t('manual.notePlaceholder')}
            onChange={(event) => set('note', event.target.value)}
          />
        </FormField>
      </div>
    </FormModal>
  );
}
