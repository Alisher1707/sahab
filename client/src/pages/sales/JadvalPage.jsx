import { Download, FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import {
  CYCLE,
  ERROR,
  cellId,
  colName,
  evaluate,
  formatValue,
} from '@/components/sales/jadval/sheet';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextInput } from '@/components/ui/TextInput';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useDaftarlar } from '@/hooks/useSales';
import { cn } from '@/utils/cn';
import { monthName } from '@/utils/date';
import { storage } from '@/utils/storage';

const KEY = (id) => `sales_jadval_${id}`;
const EMPTY = { cells: {}, rows: 30, cols: 8 };

/** Namuna: oxirgi 6 oy — tushum, xarajat, sof foyda (formula) va jami */
function sampleSheet(t, lng) {
  const cells = {
    A1: t('jadval.sample.month'),
    B1: t('jadval.sample.income'),
    C1: t('jadval.sample.expense'),
    D1: t('jadval.sample.profit'),
  };
  const now = new Date();
  for (let i = 0; i < 6; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const row = i + 2;
    cells[`A${row}`] = `${monthName(date.getMonth(), lng)} ${date.getFullYear()}`;
    cells[`D${row}`] = `=B${row}-C${row}`;
  }
  cells.A8 = t('jadval.sample.total');
  cells.B8 = '=SUM(B2:B7)';
  cells.C8 = '=SUM(C2:C7)';
  cells.D8 = '=SUM(D2:D7)';
  return { ...EMPTY, cells };
}

function load(id, sample, t, lng) {
  const saved = storage.getJSON(KEY(id));
  if (saved) return saved;
  return sample ? sampleSheet(t, lng) : EMPTY;
}

/** Sotuv → Jadval daftari (prod `sales/jadval/:daftarId`), ma'lumot shu brauzerda saqlanadi */
export default function JadvalPage() {
  const { t } = useTranslation('translation');
  const { daftarId } = useParams();
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { daftarlar, remove, rename } = useDaftarlar();
  const daftar = daftarlar.find((item) => item.id === daftarId);
  if (!daftar) {
    return (
      <div className="py-24 text-center text-[13px] text-secondary">{t('jadval.notFound')}</div>
    );
  }
  return (
    <Sheet
      key={daftar.id}
      daftar={daftar}
      onRename={(nom) => rename(daftar.id, nom)}
      onDelete={() => {
        storage.remove(KEY(daftar.id));
        remove(daftar.id);
        navigate(branchPath(branchId, BRANCH_PAGES.sales));
      }}
    />
  );
}

function Sheet({ daftar, onRename, onDelete }) {
  const { t, i18n } = useTranslation('translation');
  const [sheet, setSheet] = useState(() =>
    load(daftar.id, daftar.nom === t('nav.jadvalSampleName'), t, i18n.resolvedLanguage),
  );
  const [active, setActive] = useState('A1');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(daftar.nom);
  const [deleting, setDeleting] = useState(false);
  const values = evaluate(sheet.cells);

  const save = (next) => {
    setSheet(next);
    storage.setJSON(KEY(daftar.id), next);
  };
  const setCell = (id, value) => {
    const cells = { ...sheet.cells };
    if (value === '') delete cells[id];
    else cells[id] = value;
    save({ ...sheet, cells });
  };
  const startEdit = (id, initial) => {
    setActive(id);
    setEditing(id);
    setDraft(initial ?? sheet.cells[id] ?? '');
  };
  const commit = () => {
    if (editing) setCell(editing, draft.trim());
    setEditing(null);
  };

  const move = (dc, dr) => {
    const match = /^([A-Z]+)(\d+)$/.exec(active);
    const col = [...match[1]].reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const row = Number(match[2]) - 1;
    setActive(
      cellId(
        Math.min(sheet.cols - 1, Math.max(0, col + dc)),
        Math.min(sheet.rows - 1, Math.max(0, row + dr)),
      ),
    );
  };

  const onGridKey = (event) => {
    if (editing) return;
    const arrows = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      Tab: [1, 0],
    };
    if (arrows[event.key]) {
      event.preventDefault();
      move(...arrows[event.key]);
    } else if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault();
      startEdit(active);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      setCell(active, '');
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      startEdit(active, event.key);
    }
  };

  const exportCsv = () => {
    const lines = [];
    for (let r = 0; r < sheet.rows; r += 1) {
      const line = [];
      for (let c = 0; c < sheet.cols; c += 1) {
        const value = values[cellId(c, r)] ?? '';
        line.push(`"${String(value).replace(/"/g, '""')}"`);
      }
      lines.push(line.join(','));
    }
    while (lines.length && /^("",?)+$/.test(lines.at(-1))) lines.pop();
    const blob = new Blob([`﻿${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = `${daftar.nom}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  const shown = (id) => {
    const value = values[id];
    if (value === ERROR) return t('jadval.error');
    if (value === CYCLE) return t('jadval.cycle');
    return formatValue(value);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHead
        icon={FileSpreadsheet}
        title={
          naming ? (
            <span className="inline-block w-[280px]">
              <TextInput
                size="l"
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => {
                  setNaming(false);
                  if (name.trim()) onRename(name.trim());
                }}
                onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
              />
            </span>
          ) : (
            <span
              title={t('jadval.rename')}
              onDoubleClick={() => setNaming(true)}
              className="cursor-text"
            >
              {daftar.nom}
            </span>
          )
        }
        subtitle={t('jadval.savedLocally')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="m" onClick={() => save({ ...sheet, rows: sheet.rows + 10 })}>
              <Plus size={14} />
              {t('jadval.addRow')}
            </Button>
            <Button size="m" onClick={() => save({ ...sheet, cols: sheet.cols + 1 })}>
              <Plus size={14} />
              {t('jadval.addColumn')}
            </Button>
            <Button size="m" onClick={exportCsv}>
              <Download size={14} />
              {t('jadval.export')}
            </Button>
            <Button
              variant="flat-danger"
              size="m"
              iconOnly
              aria-label={t('jadval.delete')}
              onClick={() => setDeleting(true)}
            >
              <Trash2 size={14} />
            </Button>
          </div>
        }
      />
      <div className="flex items-center gap-2 rounded-xl bg-glass px-3 py-1.5">
        <span className="w-12 text-[12px] font-semibold text-secondary">{active}</span>
        <input
          value={editing === active ? draft : (sheet.cells[active] ?? '')}
          placeholder={t('jadval.formulaHint')}
          onFocus={() => editing !== active && startEdit(active)}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
            if (event.key === 'Escape') setEditing(null);
          }}
          onBlur={commit}
          className="h-7 min-w-0 flex-1 bg-transparent font-mono text-[13px] text-primary outline-none placeholder:text-hint"
        />
      </div>
      <div
        role="grid"
        tabIndex={0}
        onKeyDown={onGridKey}
        className="min-h-0 flex-1 thin-scrollbar overflow-auto rounded-xl border border-line outline-none"
      >
        <table className="border-collapse text-[13px]">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="sticky start-0 z-20 w-10 border border-line bg-generic" />
              {Array.from({ length: sheet.cols }, (_, c) => (
                <th
                  key={c}
                  className="min-w-[120px] border border-line bg-generic px-2 py-1 text-[12px] font-medium text-secondary"
                >
                  {colName(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: sheet.rows }, (_, r) => (
              <tr key={r}>
                <td className="sticky start-0 border border-line bg-generic px-2 text-center text-[12px] text-secondary">
                  {r + 1}
                </td>
                {Array.from({ length: sheet.cols }, (_, c) => {
                  const id = cellId(c, r);
                  const value = values[id];
                  return (
                    <td
                      key={id}
                      onClick={() => setActive(id)}
                      onDoubleClick={() => startEdit(id)}
                      className={cn(
                        'h-7 max-w-[240px] border border-line px-2 whitespace-nowrap',
                        typeof value === 'number' && 'text-end tabular-nums',
                        (value === ERROR || value === CYCLE) && 'text-text-danger',
                        active === id && 'outline-2 -outline-offset-2 outline-brand',
                      )}
                    >
                      {editing === id ? (
                        <input
                          autoFocus
                          value={draft}
                          onChange={(event) => setDraft(event.target.value)}
                          onBlur={commit}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              commit();
                              move(0, 1);
                            }
                            if (event.key === 'Escape') setEditing(null);
                          }}
                          className="h-full w-full bg-transparent font-mono outline-none"
                        />
                      ) : (
                        <span className="block truncate">{shown(id)}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={deleting}
        danger
        title={t('jadval.deleteTitle')}
        message={t('jadval.deleteMessage', { name: daftar.nom })}
        confirmText={t('jadval.delete')}
        onClose={() => setDeleting(false)}
        onConfirm={onDelete}
      />
    </div>
  );
}
