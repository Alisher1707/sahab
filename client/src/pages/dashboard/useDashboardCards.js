import { arrayMove } from '@dnd-kit/sortable';
import { useMemo } from 'react';

import { useCardPrefs, useSaveCardPrefs } from '@/hooks/useDashboard';

import { resolveCards } from './cards';

/** Kartalar tartibi va ko'rinishi: o'qish + barcha o'zgartirish amallari. */
export function useDashboardCards() {
  const { data: prefs } = useCardPrefs();
  const save = useSaveCardPrefs();

  const cards = useMemo(() => resolveCards(prefs), [prefs]);

  const persist = (nextCards) =>
    save.mutate({
      order: nextCards.map((card) => card.key),
      hidden: nextCards.filter((card) => card.hidden).map((card) => card.key),
    });

  return {
    cards,
    visibleCards: cards.filter((card) => !card.hidden),

    reorder(activeKey, overKey) {
      const from = cards.findIndex((card) => card.key === activeKey);
      const to = cards.findIndex((card) => card.key === overKey);
      if (from === -1 || to === -1) return;
      persist(arrayMove(cards, from, to));
    },

    togglePin(key) {
      persist(cards.map((card) => (card.key === key ? { ...card, hidden: !card.hidden } : card)));
    },

    showAll() {
      persist(cards.map((card) => ({ ...card, hidden: false })));
    },

    reset() {
      persist(resolveCards(null));
    },
  };
}
