import { cn } from '@/utils/cn';

/** Prod `SettingRow`: rangli ikonka, sarlavha va izoh, o'ngda boshqaruv (odatda Switch) */
export function SettingRow({ icon: Icon, tone = 'brand', title, description, control, className }) {
  return (
    <div className={cn('sh-setrow', !Icon && 'sh-setrow_noicon', className)}>
      {Icon && (
        <span className={cn('sh-icon-box sh-icon-box_l', `sh-tone_${tone}`)}>
          <Icon size={17} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <div className="sh-setrow__title">{title}</div>
        {description && <div className="sh-setrow__desc">{description}</div>}
      </div>
      {control && <div className="sh-setrow__control">{control}</div>}
    </div>
  );
}
