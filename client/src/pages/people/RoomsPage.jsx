import { DoorOpen, MapPin, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { RowMenu } from '@/components/list/RowMenu';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { PageLoader } from '@/components/ui/PageLoader';
import { Select } from '@/components/ui/Select';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { usePeopleMutation, useRoomsSummary } from '@/hooks/usePeople';
import { peopleService } from '@/services/people.service';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

const KEYS = [['rooms'], ['groups'], ['group-form']];
const errorText = (error) => error?.response?.data?.message ?? error?.message ?? '';

function RoomFormModal({ room, branches, defaultBranch, onClose }) {
  const { t } = useTranslation(['room', 'common']);
  const [form, setForm] = useState({
    name: room?.name ?? '',
    capacity: room ? String(room.capacity) : '',
    branch: room?.branch_id ?? defaultBranch ?? branches[0]?.id ?? null,
  });
  const save = usePeopleMutation(
    (payload) =>
      room ? peopleService.updateRoom(room.id, payload) : peopleService.createRoom(payload),
    KEYS,
  );
  const submit = (event) => {
    event.preventDefault();
    save.mutate(
      { name: form.name.trim(), capacity: Number(form.capacity) || 0, branch: form.branch },
      {
        onSuccess: () => {
          toast.success(t('common:success'));
          onClose();
        },
        onError: (error) => toast.error(errorText(error)),
      },
    );
  };
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <FormModal
      size="s"
      title={room ? t('edit') : t('create')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>{t('common:cancel')}</Button>
          <Button
            variant="action"
            type="submit"
            form="room-form"
            loading={save.isPending}
            disabled={!form.name.trim() || !form.branch}
          >
            {t('form.save')}
          </Button>
        </div>
      }
    >
      <form id="room-form" onSubmit={submit} className="flex flex-col gap-4">
        <FormField label={t('form.name')} htmlFor="room-name">
          <TextInput
            id="room-name"
            size="l"
            value={form.name}
            onChange={(event) => set('name')(event.target.value)}
          />
        </FormField>
        <FormField label={t('form.capacity')} htmlFor="room-capacity">
          <TextInput
            id="room-capacity"
            size="l"
            inputMode="numeric"
            value={form.capacity}
            onChange={(event) => set('capacity')(event.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </FormField>
        {branches.length > 1 && (
          <FormField label={t('columns.branch')}>
            <Select
              value={form.branch}
              onChange={set('branch')}
              options={branches.map((b) => ({ value: b.id, label: b.name }))}
            />
          </FormField>
        )}
      </form>
    </FormModal>
  );
}

function RoomTile({ room, onEdit, onDelete }) {
  const { t } = useTranslation('room');
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-inset px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[15px] font-semibold">{room.name}</span>
        <RowMenu
          items={[
            { key: 'edit', label: t('table.actions.edit'), icon: Pencil, onSelect: onEdit },
            {
              key: 'delete',
              label: t('table.actions.delete'),
              icon: Trash2,
              danger: true,
              onSelect: onDelete,
            },
          ]}
        />
      </div>
      <span className="inline-flex items-center gap-1.5 text-[12px] text-secondary">
        <Users size={13} aria-hidden="true" />
        {room.capacity} {t('table.seats')}
      </span>
    </div>
  );
}

/** Xonalar (prod `/settings/rooms`): filiallar bo'yicha xona kartalari, qidiruv va o'ng tomonda jamlama */
export default function RoomsPage() {
  const { t } = useTranslation(['room', 'common']);
  const [params, setParams] = useSearchParams();
  const { data: branches, isLoading } = useRoomsSummary();
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const remove = usePeopleMutation((id) => peopleService.deleteRoom(id), KEYS);
  const filter = params.get('branch');

  if (isLoading || !branches) return <PageLoader />;

  const allRooms = branches.flatMap((b) => b.rooms);
  const needle = search.trim().toLowerCase();
  const visible = branches
    .filter((b) => !filter || b.id === filter)
    .map((b) => ({ ...b, shown: b.rooms.filter((r) => r.name.toLowerCase().includes(needle)) }))
    .filter((b) => b.shown.length > 0 || (!needle && b.rooms.length > 0));
  const chip = (active) =>
    cn(
      'flex h-7 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors',
      active ? 'bg-brand text-white' : 'border border-line text-primary hover:bg-hover',
    );
  const setFilter = (id) => setParams(id ? { branch: id } : {}, { replace: true });
  const close = () => setModal(null);
  const totalSeats = branches.reduce((sum, b) => sum + b.capacity, 0);

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4 p-4 md:p-6">
      <PageHead
        icon={DoorOpen}
        title={t('title')}
        subtitle={t('subtitle', { rooms: allRooms.length, branches: branches.length })}
        middle={
          <TextInput
            size="l"
            className="w-full max-w-[420px]"
            startIcon={<Search size={15} />}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
          />
        }
        actions={
          <Button variant="action" onClick={() => setModal({ type: 'form' })}>
            <Plus size={15} />
            {t('common:create')}
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip(!filter)} onClick={() => setFilter(null)}>
          {t('allBranches')} <b>{allRooms.length}</b>
        </button>
        {branches.map((branch) => (
          <button
            key={branch.id}
            type="button"
            className={chip(filter === branch.id)}
            onClick={() => setFilter(branch.id)}
          >
            {branch.name} <b>{branch.rooms.length}</b>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-4">
          {visible.length === 0 && (
            <section className="sh-card">
              <div className="sh-card__body py-10 text-center text-[13px] text-secondary">
                {t('empty')}
              </div>
            </section>
          )}
          {visible.map((branch) => (
            <section key={branch.id} className="sh-card min-w-0">
              <div className="sh-card__head">
                <span className="sh-icon-box">
                  <MapPin size={16} aria-hidden="true" />
                </span>
                <span className="sh-card__title">
                  {branch.name}
                  <span className="sh-card__count">
                    {t('branchSummary', { rooms: branch.rooms.length, seats: branch.capacity })}
                  </span>
                </span>
              </div>
              <div className="sh-card__body grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {branch.shown.map((room) => (
                  <RoomTile
                    key={room.id}
                    room={room}
                    onEdit={() => setModal({ type: 'form', room })}
                    onDelete={() => setModal({ type: 'delete', room })}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="sh-card min-w-0">
          <div className="sh-card__head">
            <span className="sh-card__title">{t('byBranch')}</span>
          </div>
          <div className="sh-card__body pt-0">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-[12px] text-secondary">
                  <th className="py-2 text-start font-medium">{t('columns.branch')}</th>
                  <th className="py-2 text-end font-medium">{t('columns.rooms')}</th>
                  <th className="py-2 text-end font-medium">{t('columns.seats')}</th>
                </tr>
              </thead>
              <tbody>
                {branches.map((branch) => (
                  <tr key={branch.id} className="border-t border-line">
                    <td className="py-2 font-semibold">{branch.name}</td>
                    <td className="py-2 text-end font-semibold tabular-nums">
                      {branch.rooms.length}
                    </td>
                    <td className="py-2 text-end text-secondary tabular-nums">
                      {formatNumber(branch.capacity)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-line font-semibold">
                  <td className="py-2">{t('total')}</td>
                  <td className="py-2 text-end tabular-nums">{allRooms.length}</td>
                  <td className="py-2 text-end tabular-nums">{formatNumber(totalSeats)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {modal?.type === 'form' && (
        <RoomFormModal
          room={modal.room}
          branches={branches}
          defaultBranch={filter}
          onClose={close}
        />
      )}
      <ConfirmDialog
        open={modal?.type === 'delete'}
        title={t('delete')}
        message={t('deleteConfirm')}
        confirmText={t('table.actions.delete')}
        cancelText={t('common:cancel')}
        danger
        loading={remove.isPending}
        onClose={close}
        onConfirm={() =>
          remove.mutate(modal.room.id, {
            onSuccess: ({ data }) => {
              toast.success(data.message);
              close();
            },
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </div>
  );
}
