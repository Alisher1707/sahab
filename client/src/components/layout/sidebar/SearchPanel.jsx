import {
  ChevronRight,
  DoorOpen,
  Folders,
  GraduationCap,
  Search,
  User,
  UserRound,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Spinner } from '@/components/ui/Spinner';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { MIN_SEARCH_LENGTH, useGlobalSearch } from '@/hooks/useGlobalSearch';
import { formatPhone } from '@/utils/phone';

/**
 * Qidiruv toifalari (prod tartibi). `detail` — bitta yozuv sahifasi,
 * `list` — ro'yxat sahifasi, `searchable` — ro'yxatga ?search= bilan o'tadi.
 */
const CATEGORIES = [
  {
    key: 'students',
    icon: GraduationCap,
    detail: (id) => `${BRANCH_PAGES.students}/${id}`,
    list: BRANCH_PAGES.students,
    searchable: true,
  },
  {
    key: 'groups',
    icon: Folders,
    detail: (id) => `${BRANCH_PAGES.groups}/${id}`,
    list: BRANCH_PAGES.groups,
    searchable: true,
  },
  { key: 'teachers', icon: UserRound, detail: (id) => `${BRANCH_PAGES.teacher}/${id}` },
  { key: 'staff', icon: Users, detail: (id) => `${BRANCH_PAGES.staff}/${id}` },
  { key: 'rooms', icon: DoorOpen, detail: () => BRANCH_PAGES.rooms },
];

const initialsOf = (title) =>
  (title || '?')
    .split(' ')
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();

function Message({ icon: Icon, title, children, className }) {
  return (
    <div className={className}>
      <Icon size={32} className="text-secondary" aria-hidden="true" />
      {title && (
        <span className="text-[13px] leading-[18px] font-medium text-primary">{title}</span>
      )}
      <span className="mx-auto block max-w-[80%] text-[9px] leading-3 text-secondary">
        {children}
      </span>
    </div>
  );
}

/** "Qidirish" paneli: talaba, guruh, ustoz, xodim va xonalar bo'yicha tezkor qidiruv (prod). */
export function SearchPanel({ onClose }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const branchId = useBranchId();
  const [value, setValue] = useState('');
  const { data, isFetching, query } = useGlobalSearch(value, branchId);

  const results = data?.data;
  const hasResults = CATEGORIES.some((c) => (results?.[c.key]?.results.length ?? 0) > 0);
  const tooShort = query.length < MIN_SEARCH_LENGTH;

  const go = (path) => {
    navigate(branchPath(branchId, path));
    onClose();
  };

  const openItem = (category, item) => {
    if (category.detail) go(category.detail(item.id));
    else if (category.list) go(category.list);
  };

  const openList = (category) =>
    go(
      category.searchable ? `${category.list}?search=${encodeURIComponent(query)}` : category.list,
    );

  return (
    <div className="flex h-full w-[300px] flex-col">
      <div className="flex flex-col gap-3 p-3">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-[20px] leading-6 font-semibold text-primary">
            {t('search.title')}
          </h2>
          <span className="mt-1 text-[9px] leading-3 text-[oklch(0.551_0.027_264.364)]">
            {t('search.subtitle')}
          </span>
        </div>
        <label className="flex h-8 items-center rounded-xl border border-ctl-line bg-ctl transition-colors focus-within:border-line-active hover:border-line-hover">
          <Search size={15} className="ms-2.5 me-0.5 shrink-0 text-secondary" aria-hidden="true" />
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus -- panel ochilganda darhol yozish uchun (prod kabi)
            autoFocus
            type="search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('search.placeholder')}
            aria-label={t('search.placeholder')}
            className="h-full min-w-0 flex-1 bg-transparent py-[7px] ps-1.5 pe-2 text-[13px] leading-4 text-primary outline-none placeholder:text-hint [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      </div>

      <div className="flex-1 thin-scrollbar overflow-y-auto">
        {isFetching && !tooShort && !hasResults && (
          <div className="flex justify-center py-12 text-secondary">
            <Spinner />
          </div>
        )}

        {tooShort && (
          <Message icon={Search} className="flex flex-col items-center gap-2 py-8 text-center">
            {t('search.emptyState')}
          </Message>
        )}

        {!tooShort && !isFetching && !hasResults && (
          <Message
            icon={User}
            title={t('search.noResults')}
            className="flex flex-col items-center gap-2 px-4 py-12 text-center"
          >
            {t('search.noResultsDescription', { query })}
          </Message>
        )}

        {!tooShort &&
          hasResults &&
          CATEGORIES.map((category) => {
            const group = results[category.key];
            if (!group?.results.length) return null;
            const Icon = category.icon;
            const hasMore = group.count > group.results.length;

            return (
              <div key={category.key} className="mb-1">
                <div className="flex items-center gap-2 px-3 pt-3 pb-1">
                  <Icon size={14} className="text-secondary" aria-hidden="true" />
                  <span className="text-[11px] leading-4 text-secondary uppercase">
                    {t(`raw.searchCategories.${category.key}`)}
                  </span>
                  <span className="text-[11px] leading-4 text-hint">{group.count}</span>
                </div>

                {group.results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openItem(category, item)}
                    className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-start transition-colors hover:bg-hover"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--sh-brand)_13%,transparent)] text-[13px] font-semibold text-text-brand">
                      {initialsOf(item.title)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] leading-5 text-primary">
                        {item.title}
                      </span>
                      {item.subtitle && (
                        <span className="block truncate text-[9px] leading-3 text-secondary">
                          {/^\+?\d{9,}$/.test(item.subtitle)
                            ? formatPhone(item.subtitle)
                            : item.subtitle}
                        </span>
                      )}
                    </span>
                  </button>
                ))}

                {hasMore && category.list && (
                  <button
                    type="button"
                    onClick={() => openList(category)}
                    className="flex w-full cursor-pointer items-center gap-1 px-3 py-2 text-text-info transition-colors hover:bg-hover"
                  >
                    <span className="text-[9px] leading-3">
                      {t('search.seeMore', { count: group.count })}
                    </span>
                    <ChevronRight size={12} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}
