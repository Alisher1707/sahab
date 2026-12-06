import { useTranslation } from 'react-i18next';

import { usePublicOrganization } from '@/hooks/useOrganization';

/** Kirish kartasi tepasidagi markaz logotipi va nomi. */
export function OrganizationBadge() {
  const { t } = useTranslation();
  const { data: organization, isPending } = usePublicOrganization();

  if (isPending) {
    return <div className="h-10" aria-hidden="true" />;
  }

  if (!organization) return null;

  return (
    <div className="flex items-center gap-3">
      {organization.logo ? (
        <img
          src={organization.logo}
          alt={organization.name}
          className="size-10 rounded-[10px] object-contain"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-[10px] bg-ctl text-[15px] font-semibold text-primary"
        >
          {organization.name.charAt(0)}
        </span>
      )}
      <div className="flex flex-col gap-0.5">
        <span className="text-[15px] leading-5 font-semibold text-primary">
          {organization.name}
        </span>
        <span className="text-[11px] leading-4 text-hint">
          {organization.type ?? t('organization.defaultType')}
        </span>
      </div>
    </div>
  );
}
