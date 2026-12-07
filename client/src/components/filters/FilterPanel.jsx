import { ChevronDown, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

import { describeRule } from './describe';
import { FieldEditor } from './FieldEditor';

const GAP = 6;
const PAD = 8;
const PANEL_WIDTH = 1040;
const EDITOR_WIDTH = 404;

function FieldBox({ field, rule, expanded, onExpand, onRemoveValue, boxRef }) {
  const { t } = useTranslation('filters');
  const info = rule ? describeRule(rule, field, t) : null;
  const active = Boolean(rule);

  return (
    <div
      ref={boxRef}
      className={cn(
        'rounded-md border transition-colors',
        expanded
          ? 'border-line-brand bg-selection'
          : active
            ? 'border-line-brand'
            : 'border-line hover:bg-generic',
      )}
    >
      <button
        type="button"
        onClick={onExpand}
        title={field.label}
        className="flex w-full items-center gap-1.5 px-2 py-1 text-start"
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[13px] leading-4',
            active ? 'text-primary' : 'text-secondary',
          )}
        >
          {field.label}
        </span>
        {info?.op && (
          <span className="shrink-0 text-[11px] leading-4 text-text-brand">{info.op}</span>
        )}
        <ChevronDown size={12} className="shrink-0 text-secondary" aria-hidden="true" />
      </button>
      {info?.values.length > 0 && (
        <div
          className={cn('flex flex-wrap gap-[3px] px-2 pb-1', expanded && 'pointer-events-none')}
        >
          {info.values.map((value) => (
            <button
              key={value.key}
              type="button"
              onClick={() => onRemoveValue(value.key)}
              title={`${value.label} — ${t('chip.remove')}`}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-selection px-1.5 text-[10px] leading-4 font-semibold text-text-brand transition-opacity hover:opacity-70"
            >
              <span className="truncate">{value.label}</span>
              <X size={9} className="shrink-0 opacity-60" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Universal filtr paneli (prod `FilterPanelPopup`): bo'limlar bo'yicha maydonlar to'ri,
 * maydon bosilsa — tahrirlagich, pastda "N ta talaba", "Tozalash", "Tayyor".
 *
 * schema: { sections: [{ key, label, fields: [{ key, label, type, options?, periods?, quick?, hint? }] }] }
 * panel: useFilterPanel(); filter: useFilterState() natijasi; facets: { counts, total }; noun(n) → "26 ta talaba"
 */
export function FilterPanel({ panel, anchorRef, schema, filter, facets, noun }) {
  const { t } = useTranslation('filters');
  const rootRef = useRef(null);
  const boxRefs = useRef({});
  const [position, setPosition] = useState(null);
  const expanded = panel.open ? panel.field : null;
  const setExpanded = panel.setField;
  const [editorPos, setEditorPos] = useState(null);

  const place = useCallback(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    if (!anchor) return;
    const width = Math.min(PANEL_WIDTH, window.innerWidth * 0.94);
    const content = anchorRef.current.closest('main')?.getBoundingClientRect();
    const center = content ? content.left + content.width / 2 : window.innerWidth / 2;
    const left = Math.min(Math.max(PAD, center - width / 2), window.innerWidth - width - PAD);
    setPosition({ top: anchor.bottom + GAP, left, width });
  }, [anchorRef]);

  const placeEditor = useCallback(() => {
    const box = expanded && boxRefs.current[expanded]?.getBoundingClientRect();
    const root = rootRef.current?.getBoundingClientRect();
    if (!box || !root) {
      setEditorPos(null);
      return;
    }
    const left = Math.min(box.left - root.left, root.width - EDITOR_WIDTH - 12);
    setEditorPos({ top: box.bottom - root.top + 4, left: Math.max(12, left) });
  }, [expanded]);

  useLayoutEffect(() => {
    if (!panel.open) return undefined;
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [panel.open, place]);

  useLayoutEffect(() => {
    placeEditor();
  }, [placeEditor, position, filter.tree]);

  useEffect(() => {
    if (!panel.open) return undefined;
    const onPointerDown = (event) => {
      const target = event.target;
      if (rootRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      if (target.closest?.('[data-popover-panel]')) return;
      panel.close();
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (expanded) setExpanded(null);
      else panel.close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [panel, anchorRef, expanded, setExpanded]);

  if (!panel.open || !schema) return null;

  const fieldOf = (key) =>
    schema.sections.flatMap((section) => section.fields).find((field) => field.key === key);
  const editingField = expanded ? fieldOf(expanded) : null;

  const removeValue = (field, key) => {
    const rule = filter.getRule(field.key);
    if (!rule) return;
    if (Array.isArray(rule.value) && (rule.op === 'in' || rule.op === 'not_in')) {
      const next = rule.value.filter((v) => String(v) !== key);
      filter.setValue(field.key, next.length ? rule.op : null, next);
    } else {
      filter.removeRule(field.key);
    }
  };

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      style={{
        top: position?.top ?? -9999,
        left: position?.left ?? -9999,
        width: position?.width,
        visibility: position ? 'visible' : 'hidden',
      }}
      className="fixed z-[1050] flex max-h-[80vh] flex-col rounded-xl border border-line bg-float text-primary shadow-[var(--sh-float-shadow)]"
    >
      <div
        className="min-h-0 flex-1 thin-scrollbar overflow-y-auto px-3 py-1.5"
        onScroll={placeEditor}
      >
        {schema.sections.map((section) => (
          <div key={section.key} className="mt-2.5 first:mt-1">
            <span className="mb-0.5 block text-[11px] leading-4 tracking-wide text-secondary uppercase">
              {section.label}
            </span>
            <div
              className="grid items-start gap-1"
              style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}
            >
              {section.fields.map((field) => (
                <FieldBox
                  key={field.key}
                  field={field}
                  rule={filter.getRule(field.key)}
                  expanded={expanded === field.key}
                  onExpand={() => setExpanded((cur) => (cur === field.key ? null : field.key))}
                  onRemoveValue={(key) => removeValue(field, key)}
                  boxRef={(node) => {
                    boxRefs.current[field.key] = node;
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 rounded-b-xl border-t border-line px-3 py-1.5">
        <span className="text-[13px] tabular-nums">
          {facets?.total !== undefined ? noun(facets.total) : '…'}
        </span>
        <span className="flex-1" />
        <Button variant="flat" size="m" disabled={filter.count === 0} onClick={filter.clear}>
          {t('panel.clear')}
        </Button>
        <Button variant="action" size="m" onClick={panel.close}>
          {t('panel.done')}
        </Button>
      </div>

      {editingField && editorPos && (
        <div
          style={{ top: editorPos.top, left: editorPos.left, width: EDITOR_WIDTH }}
          className="absolute z-10 rounded-xl border border-line-brand bg-float shadow-[var(--sh-float-shadow)]"
        >
          <FieldEditor
            key={editingField.key}
            field={editingField}
            rule={filter.getRule(editingField.key)}
            counts={facets?.counts?.[editingField.key]}
            total={facets?.total}
            onChange={(op, value) => filter.setValue(editingField.key, op, value)}
            onClose={() => setExpanded(null)}
          />
        </div>
      )}
    </div>,
    document.body,
  );
}
