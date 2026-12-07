import { Building2, Pencil, Percent, Phone, Trash2, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import { cn } from '@/utils/cn';
import { formatPhone } from '@/utils/phone';

import { fmtDate, overallStatus } from './helpers';
import { SplitButton } from './SplitButton';

/** "Sharipova Kamola" → "SK" (prod PersonAvatar) */
const initials = (name = '') => {
  const parts = name
    .replace(/[^\p{L}\s'ʻʼ‘’-]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '•';
};

export function PersonAvatar({ name, src, className }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn('size-16 shrink-0 rounded-full object-cover ring-2 ring-line', className)}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-flex size-16 shrink-0 items-center justify-center rounded-full bg-selection text-[22px] font-semibold tracking-wide text-text-brand ring-2 ring-line select-none max-md:size-12 max-md:text-base',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/**
 * Talaba sahifasi sarlavhasi (prod ho): orqaga, avatar, ism, holat yorliqlari, telefon,
 * filial, qo'shilgan sana; o'ngda chegirma, tahrirlash, to'lov (+ moliya menyusi), o'chirish.
 */
export function DetailHeader({ student, financeItems, onDiscount, onEdit, onPayment, onDelete }) {
  const { t } = useTranslation(['student', 'common']);
  const navigate = useNavigate();
  const status = overallStatus(student);
  const since = student.joined_date || student.created_at;

  const actions = (compact) => (
    <>
      <Button
        size={compact ? 'm' : 'l'}
        iconOnly={compact}
        onClick={onDiscount}
        title={compact ? t('detailHeader.discount') : undefined}
      >
        <Percent size={compact ? 14 : 16} aria-hidden="true" />
        {!compact && t('detailHeader.discount')}
      </Button>
      <Button
        size={compact ? 'm' : 'l'}
        iconOnly={compact}
        onClick={onEdit}
        title={compact ? t('detailHeader.edit') : undefined}
      >
        <Pencil size={compact ? 14 : 16} aria-hidden="true" />
        {!compact && t('detailHeader.edit')}
      </Button>
      <SplitButton
        size={compact ? 'm' : 'l'}
        iconSize={compact ? 14 : 16}
        compact={compact}
        label={t('detailHeader.payment')}
        icon={Wallet}
        onClick={onPayment}
        items={financeItems}
      />
      <Button
        variant="outlined-danger"
        size={compact ? 'm' : 'l'}
        iconOnly
        onClick={onDelete}
        title={t('common:delete')}
        aria-label={t('common:delete')}
      >
        <Trash2 size={compact ? 14 : 16} aria-hidden="true" />
      </Button>
    </>
  );

  return (
    <PageHead
      onBack={() => navigate(-1)}
      avatar={<PersonAvatar name={student.full_name} src={student.photo} />}
      title={student.full_name}
      tags={
        <>
          {student.is_archived ? (
            <Label theme="warning" size="s" dot>
              {t('detail.archived')}
            </Label>
          ) : (
            <Label theme={status.theme} size="s" dot>
              {t(`studentsList.status.${status.key}`)}
            </Label>
          )}
          {student.balance < 0 && (
            <Label theme="danger" size="s" dot>
              {t('studentsList.debtor')}
            </Label>
          )}
        </>
      }
      subtitle={
        <>
          {student.phone_number && (
            <span className="inline-flex items-center gap-1.5">
              <Phone size={13} aria-hidden="true" />
              <a href={`tel:${student.phone_number}`} className="hover:text-primary">
                {formatPhone(student.phone_number)}
              </a>
            </span>
          )}
          {student.branch_name && (
            <span className="inline-flex items-center gap-1.5">
              · <Building2 size={13} aria-hidden="true" />
              {student.branch_name}
            </span>
          )}
          {since && (
            <span title={t('detailSidebar.joinedDate')}>
              · {t('detail.since', { date: fmtDate(since) })}
            </span>
          )}
        </>
      }
      actions={
        <>
          <div className="hidden items-center gap-2 lg:flex">{actions(false)}</div>
          <div className="flex items-center gap-2 overflow-x-auto lg:hidden">{actions(true)}</div>
        </>
      }
    />
  );
}
