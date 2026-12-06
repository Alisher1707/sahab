import { Check, ChevronRight, Network } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageLoader } from '@/components/ui/PageLoader';
import { ALL_BRANCHES } from '@/config/routes';
import { useBranches } from '@/hooks/useAccount';
import { useBranchId } from '@/hooks/useBranchId';
import { useSwitchBranch } from '@/hooks/useSwitchBranch';
import { cn } from '@/utils/cn';

import { useHelpMode } from '../helpMode';
import { SidebarItem } from './SidebarItem';

/** Tanlangan filial belgisi: ko'k doira ichida oq belgi */
const SelectedMark = () => (
  <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-brand text-white">
    <Check size={10} strokeWidth={3.5} aria-hidden="true" />
  </span>
);

/**
 * Menyudagi filial bandi va uning yonida ochiladigan ro'yxat:
 * "Barcha filiallar" + har bir filial. Tanlanganida sahifa shu filial uchun qayta ochiladi.
 */
export function BranchPicker({ compact, helpProps }) {
  const { t } = useTranslation();
  const branchId = useBranchId();
  const { data: branches = [] } = useBranches();
  const { enabled: helpMode } = useHelpMode();
  const { switchBranch, switching } = useSwitchBranch();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  // Yordam rejimida ro'yxat ochilmaydi (u yerda "i" oynasi ishlaydi)
  const isOpen = open && !helpMode;
  const isAll = branchId === ALL_BRANCHES;
  const current = branches.find((branch) => branch.id === branchId);
  const label = isAll ? t('branch.all') : current?.name;

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const options = [{ id: ALL_BRANCHES, name: t('branch.all') }, ...branches];

  return (
    <div ref={rootRef} className="relative">
      <SidebarItem
        {...helpProps}
        compact={compact}
        helpKey="branch"
        onClick={() => setOpen((value) => !value)}
        ariaExpanded={isOpen}
        icon={<Network size={18} aria-hidden="true" />}
        title={
          <span className="flex min-w-0 items-center gap-2">
            <span className="size-2 shrink-0 rounded-full bg-[#22c55e]" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </span>
        }
        adornment={!helpMode && <ChevronRight size={16} className="ms-auto shrink-0" />}
      />

      {isOpen && (
        <div
          role="menu"
          aria-label={t('branch.choose')}
          className="absolute start-[calc(100%+12px)] top-0 z-50 rounded-2xl border border-line bg-float text-primary"
        >
          {/* Strelka: menyu bandiga ishora */}
          <span
            aria-hidden="true"
            className="absolute -start-[6px] top-[14px] size-[11px] rotate-45 rounded-[2px] border-s border-b border-line bg-float"
          />
          <div className="relative flex min-w-[200px] flex-col gap-0.5 p-2">
            {options.map((option) => {
              const selected = option.id === branchId;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => switchBranch(option.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl p-[10px] text-start text-[13px] leading-[18px] whitespace-nowrap transition-colors hover:bg-hover',
                  )}
                >
                  <span className="flex items-center gap-2">{option.name}</span>
                  {selected && <SelectedMark />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {switching && <PageLoader label={t('branch.switching')} />}
    </div>
  );
}
