import { ArrowLeft } from 'lucide-react';
import { createElement, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { notificationIcon } from '@/components/notifications/notificationIcons';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Switch } from '@/components/ui/Switch';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from '@/hooks/useNotifications';

/** Bildirishnoma sozlamalari: har bir hodisa uchun yoqish/o'chirish (bo'limlar bo'yicha) */
export default function NotificationSettingsPage() {
  const { t } = useTranslation('notification');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { data, isLoading } = useNotificationPreferences();
  const save = useSaveNotificationPreferences();
  /** Saqlanayotgan o'zgarishlar (optimistik holat) */
  const [pending, setPending] = useState({});

  const valueOf = (pref) => pending[pref.event] ?? pref.in_app;

  const forget = (event) =>
    setPending((current) => {
      const { [event]: _removed, ...rest } = current;
      return rest;
    });

  const toggle = (pref, checked) => {
    setPending((current) => ({ ...current, [pref.event]: checked }));
    save.mutate([{ event: pref.event, in_app: checked }], {
      onSuccess: () => forget(pref.event),
      onError: () => {
        forget(pref.event);
        toast.error(t('settings.saveError'));
      },
    });
  };

  const sections = useMemo(() => {
    if (!data) return [];
    const byCategory = new Map();
    data.preferences.forEach((pref) => {
      const list = byCategory.get(pref.category);
      if (list) list.push(pref);
      else byCategory.set(pref.category, [pref]);
    });
    return data.categories
      .filter((c) => byCategory.has(c.code))
      .map((c) => ({
        code: c.code,
        label: t(`categories.${c.code}`, { defaultValue: c.label }),
        items: byCategory.get(c.code),
      }));
  }, [data, t]);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <header className="flex items-center gap-3">
        <Button
          variant="flat"
          size="m"
          iconOnly
          className="text-primary"
          aria-label={t('actions.back')}
          onClick={() => navigate(branchPath(branchId, BRANCH_PAGES.notifications))}
        >
          <ArrowLeft size={16} />
        </Button>
        <div>
          <h1 className="m-0 text-[17px] leading-6 font-semibold">{t('settings.title')}</h1>
          <span className="block text-[13px] leading-[18px] text-secondary">
            {t('settings.subtitle')}
          </span>
        </div>
      </header>

      {isLoading ? (
        <div className="flex justify-center py-12 text-secondary">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {sections.map((section) => (
            <section key={section.code} className="overflow-hidden rounded-[20px] glass-card">
              <div className="border-b border-line px-4 py-3">
                <h2 className="m-0 text-[15px] leading-5 font-semibold">{section.label}</h2>
              </div>
              <ul className="m-0 list-none p-0">
                {section.items.map((pref) => (
                  <li
                    key={pref.event}
                    className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-hover text-secondary">
                      {createElement(notificationIcon(pref.event, pref.category), {
                        size: 16,
                        'aria-hidden': true,
                      })}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-5">
                        {t(`events.${pref.event}`, { defaultValue: pref.label })}
                      </span>
                      {pref.locked && (
                        <span className="block text-[11px] leading-4 text-secondary">
                          {t('settings.lockedHint')}
                        </span>
                      )}
                    </div>
                    <Switch
                      checked={pref.locked ? true : valueOf(pref)}
                      disabled={pref.locked}
                      onChange={(checked) => toggle(pref, checked)}
                      aria-label={t(`events.${pref.event}`, { defaultValue: pref.label })}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <span className="text-[11px] leading-4 text-secondary">{t('settings.personalNote')}</span>
        </div>
      )}
    </div>
  );
}
