import { ArrowLeft, CircleCheck, Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormModal } from '@/components/ui/FormModal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { Switch } from '@/components/ui/Switch';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useApproveReply,
  useCommentRules,
  useCreateCommentRule,
  useDeleteCommentRule,
  useRejectReply,
  useReplyVerdict,
  useSocialBackfill,
  useSocialReplies,
  useSocialSettings,
  useStartSocialBackfill,
  useUpdateCommentRule,
  useUpdateSocialSettings,
} from '@/hooks/useSales';
import { cn } from '@/utils/cn';

import { errorText, shortDate } from '../salesUtils';
import { SOCIAL_CHANNELS } from './socialUtils';
import { ChannelIcon, OutlinedAlert } from './SocialStatusBar';

const PAGE = 20;

/** Bo'sh holat (prod `EmptyState`) */
function Empty({ title, description }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center">
      <CircleCheck size={22} className="text-text-positive" />
      <span className="text-[14px] font-semibold">{title}</span>
      {description && <span className="text-[13px] text-secondary">{description}</span>}
    </div>
  );
}

/** Bitta AI javobi kartochkasi (prod `qt`) */
function ReplyCard({ reply, canTrain }) {
  const { t } = useTranslation('marketing-social');
  const branchId = useBranchId();
  const [text, setText] = useState(reply.text);
  const [reason, setReason] = useState('');
  const [wrong, setWrong] = useState(false);
  const approve = useApproveReply();
  const reject = useRejectReply();
  const verdict = useReplyVerdict();
  const fail = (error) => toast.error(errorText(error));
  const proposed = reply.status === 'proposed';
  const edited = text.trim() !== reply.text;

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-[var(--sh-base-bg)] p-3">
      <div className="flex items-center gap-2">
        <ChannelIcon channel={reply.channel} size={15} />
        <Link
          to={branchPath(branchId, `${BRANCH_PAGES.salesSocial}/leads/${reply.lead.id}`)}
          className="min-w-0 truncate text-[13px] font-semibold hover:underline"
        >
          {reply.lead.full_name}
        </Link>
        <span className="ms-auto shrink-0 text-[12px] text-hint">
          {shortDate(reply.created_at)}
        </span>
      </div>
      {reply.incoming && (
        <div className="flex flex-col gap-0.5">
          <span className="text-[12px] text-secondary">{t('reply.customer')}</span>
          <span className="rounded-lg bg-generic px-2.5 py-1.5 text-[13px]">{reply.incoming}</span>
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2 text-[12px] text-secondary">
          {t('reply.aiAnswer')}
          {reply.confidence !== null && (
            <span title={t('reply.confidenceHint')}>
              · {t('reply.confidence', { value: reply.confidence })}
            </span>
          )}
        </span>
        {proposed ? (
          <TextArea rows={3} value={text} onChange={(event) => setText(event.target.value)} />
        ) : (
          <span className="rounded-lg bg-tone-info-bg px-2.5 py-1.5 text-[13px]">{reply.text}</span>
        )}
      </div>
      {proposed ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="action"
            size="m"
            loading={approve.isPending}
            onClick={() =>
              approve.mutate(
                { id: reply.id, ...(edited ? { text: text.trim() } : {}) },
                { onError: fail },
              )
            }
          >
            {edited ? t('reply.sendEdited') : t('reply.send')}
          </Button>
          <Button
            size="m"
            loading={reject.isPending}
            onClick={() => reject.mutate(reply.id, { onError: fail })}
          >
            {t('reply.reject')}
          </Button>
        </div>
      ) : (
        <span className="text-[12px] text-secondary">
          {reply.auto
            ? t('reply.sentAuto', { time: shortDate(reply.decided_at ?? reply.created_at) })
            : t('reply.sentBy', {
                name: reply.decided_by?.name ?? '—',
                time: shortDate(reply.decided_at ?? reply.created_at),
              })}
        </span>
      )}
      {canTrain &&
        (reply.verdict === null ? (
          wrong ? (
            <div className="flex flex-col gap-2">
              <TextArea
                rows={2}
                value={reason}
                placeholder={t('verdict.wrongReason')}
                onChange={(event) => setReason(event.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  size="s"
                  variant="action"
                  loading={verdict.isPending}
                  onClick={() =>
                    verdict.mutate({ id: reply.id, correct: false, reason }, { onError: fail })
                  }
                >
                  {t('common.save')}
                </Button>
                <Button size="s" variant="flat" onClick={() => setWrong(false)}>
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button
                size="s"
                onClick={() => verdict.mutate({ id: reply.id, correct: true }, { onError: fail })}
              >
                {t('verdict.correct')}
              </Button>
              <Button size="s" onClick={() => setWrong(true)}>
                {t('verdict.wrong')}
              </Button>
            </div>
          )
        ) : (
          <span
            className={cn('text-[12px]', reply.verdict ? 'text-text-positive' : 'text-text-danger')}
          >
            {reply.verdict ? t('verdict.isCorrect') : t('verdict.isWrong')}
            {reply.verdict_reason ? ` — ${reply.verdict_reason}` : ''}
          </span>
        ))}
    </div>
  );
}

/** "AI javoblari" yon paneli (prod `vs`): tasdiq kutayotgan va yuborilgan javoblar */
export function RepliesDrawer({ open, onClose, canTrain = true }) {
  const { t } = useTranslation('marketing-social');
  const [tab, setTab] = useState('proposed');
  const [limit, setLimit] = useState(PAGE);
  const status = tab === 'proposed' ? 'proposed' : 'sent,edited';
  const { data, isLoading, isFetching } = useSocialReplies({ status, limit }, open);
  const list = data?.data;
  const rows = list?.results ?? [];
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end bg-black/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-label={t('pending.title')}
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-[520px] max-w-full flex-col bg-[var(--sh-base-bg)] shadow-2xl"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 grow">
            <span className="block truncate text-[17px] font-semibold">{t('pending.title')}</span>
            <span className="block text-[12px] text-secondary">{t('pending.subtitle')}</span>
          </div>
          <Button
            variant="flat"
            size="m"
            iconOnly
            aria-label={t('common.cancel')}
            onClick={onClose}
          >
            <X size={16} />
          </Button>
        </div>
        <div className="shrink-0 px-4 pt-3">
          <SegmentedControl
            size="m"
            className="w-full [&>button]:flex-1"
            value={tab}
            onChange={(value) => {
              setTab(value);
              setLimit(PAGE);
            }}
            options={[
              { value: 'proposed', label: t('pending.tabProposed') },
              { value: 'sent', label: t('pending.tabSent') },
            ]}
          />
        </div>
        <div className="min-h-0 grow thin-scrollbar overflow-y-auto px-4 py-3">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner className="size-6" />
            </div>
          ) : rows.length === 0 ? (
            <Empty
              title={t(tab === 'proposed' ? 'pending.emptyProposed' : 'pending.emptySent')}
              description={tab === 'proposed' ? t('pending.emptyProposedHint') : undefined}
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              <span className="text-[12px] text-secondary">
                {t('pending.count', { count: list?.count ?? rows.length })}
              </span>
              {rows.map((reply) => (
                <ReplyCard key={reply.id} reply={reply} canTrain={canTrain} />
              ))}
              {(list?.count ?? 0) > rows.length && (
                <Button
                  variant="flat"
                  size="m"
                  loading={isFetching}
                  onClick={() => setLimit((value) => value + PAGE)}
                >
                  {t('pending.more')}
                </Button>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}

/** Sozlama qatori: sarlavha, izoh, o'ngda boshqaruv */
function Row({ title, description, control }) {
  return (
    <div className="flex items-start gap-4 border-b border-line py-3 last:border-b-0">
      <div className="flex min-w-0 grow flex-col gap-0.5">
        <span className="text-[14px] leading-5">{title}</span>
        {description && <span className="text-[12px] text-secondary">{description}</span>}
      </div>
      {control && <div className="shrink-0">{control}</div>}
    </div>
  );
}

const Group = ({ title, children }) => (
  <div className="flex flex-col">
    <span className="mb-1 text-[14px] font-semibold">{title}</span>
    <div className="flex flex-col">{children}</div>
  </div>
);

const pickDraft = ({ readiness: _r, updated_at: _u, followup_sms_template_name: _n, ...rest }) => ({
  ...rest,
  channels: { ...rest.channels },
});

/** AI suhbatdosh sozlamalari (prod `zs`) */
export function SettingsModal({ onClose }) {
  const { t } = useTranslation('marketing-social');
  const branchId = useBranchId();
  const { data } = useSocialSettings();
  const update = useUpdateSocialSettings();
  const server = data?.data;
  const [draft, setDraft] = useState(null);
  if (server && !draft) setDraft(pickDraft(server));
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const setChannel = (key, value) =>
    setDraft((current) => ({ ...current, channels: { ...current.channels, [key]: value } }));
  const dirty =
    Boolean(draft && server) && JSON.stringify(draft) !== JSON.stringify(pickDraft(server));
  const readiness = server?.readiness;
  const number = (key, min, max) => (
    <TextInput
      size="l"
      type="number"
      min={min}
      max={max}
      className="!w-24"
      value={draft[key]}
      onChange={(event) =>
        set(key, Math.max(min, Math.min(max, Number(event.target.value || min))))
      }
    />
  );

  return (
    <FormModal
      size="l"
      title={t('settings.title')}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={update.isPending}
            disabled={!dirty || (draft?.followup_sms_enabled && !draft.followup_sms_template)}
            onClick={() =>
              update.mutate(draft, {
                onSuccess: onClose,
                onError: (error) => toast.error(errorText(error)),
              })
            }
          >
            {t('common.save')}
          </Button>
        </div>
      }
    >
      {!draft ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="h-12 animate-pulse rounded-lg bg-generic" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <Row
            title={t('settings.enabled')}
            description={t('settings.enabledHint')}
            control={
              <Switch
                size="l"
                checked={draft.enabled}
                onChange={(value) => set('enabled', value)}
              />
            }
          />
          <Group title={t('settings.channels')}>
            {SOCIAL_CHANNELS.map((channel) => (
              <Row
                key={channel}
                title={
                  <span className="inline-flex items-center gap-1.5">
                    <ChannelIcon channel={channel} size={15} />
                    {t(`channels.${channel}`)}
                  </span>
                }
                description={t(`settings.channelHint.${channel}`)}
                control={
                  <Switch
                    checked={draft.channels[channel] ?? channel !== 'telegram_bot'}
                    onChange={(value) => setChannel(channel, value)}
                  />
                }
              />
            ))}
            <Row
              title={t('settings.telegramToSocial')}
              description={t('settings.telegramToSocialHint')}
              control={
                <Switch
                  checked={draft.telegram_bot_to_social}
                  onChange={(value) => set('telegram_bot_to_social', value)}
                />
              }
            />
          </Group>
          <Group title={t('settings.mode')}>
            <SegmentedControl
              size="m"
              className="w-full [&>button]:flex-1"
              value={draft.mode}
              onChange={(value) => set('mode', value)}
              options={[
                { value: 'confirm', label: t('mode.confirm') },
                { value: 'auto', label: t('mode.auto') },
              ]}
            />
            <span className="mt-1.5 text-[12px] text-secondary">
              {draft.mode === 'auto' ? t('settings.modeAutoHint') : t('settings.modeConfirmHint')}
            </span>
            {draft.mode === 'auto' && readiness && !readiness.ready && (
              <div className="mt-2">
                <OutlinedAlert
                  theme="warning"
                  title={t('settings.notReadyTitle')}
                  message={t('settings.notReady', {
                    accuracy: readiness.accuracy ?? 0,
                    total: readiness.total,
                    min_total: readiness.min_total,
                    min_rate: readiness.min_rate,
                  })}
                />
              </div>
            )}
            {draft.mode === 'auto' && (
              <Row
                title={t('settings.threshold')}
                description={t('settings.thresholdHint')}
                control={
                  <span className="flex items-center gap-1.5">
                    {number('auto_threshold', 0, 100)}%
                  </span>
                }
              />
            )}
          </Group>
          <Group title={t('settings.style')}>
            <Row
              title={t('settings.tellsPrice')}
              description={t('settings.tellsPriceHint')}
              control={
                <Switch
                  checked={draft.tells_price}
                  onChange={(value) => set('tells_price', value)}
                />
              }
            />
            <Row
              title={t('settings.discount')}
              description={t('settings.discountHint')}
              control={
                <Switch
                  checked={draft.discusses_discount}
                  onChange={(value) => set('discusses_discount', value)}
                />
              }
            />
            <Row
              title={t('settings.tone')}
              control={
                <SegmentedControl
                  size="m"
                  value={draft.tone}
                  onChange={(value) => set('tone', value)}
                  options={[
                    { value: 'friendly', label: t('tone.friendly') },
                    { value: 'formal', label: t('tone.formal') },
                  ]}
                />
              }
            />
            <Row
              title={t('settings.customerLanguage')}
              description={t('settings.customerLanguageHint')}
              control={
                <Switch
                  checked={draft.reply_in_customer_language}
                  onChange={(value) => set('reply_in_customer_language', value)}
                />
              }
            />
          </Group>
          <Group title={t('settings.timing')}>
            <Row
              title={t('settings.offHours')}
              description={t(`offHours.${draft.off_hours_mode}Hint`)}
              control={
                <span className="block w-[220px]">
                  <Select
                    size="m"
                    value={draft.off_hours_mode}
                    onChange={(value) => set('off_hours_mode', value ?? 'reply')}
                    options={['reply', 'note', 'silent'].map((value) => ({
                      value,
                      label: t(`offHours.${value}`),
                    }))}
                  />
                </span>
              }
            />
            <Row
              title={t('settings.quiet')}
              description={t('settings.quietHint')}
              control={number('operator_quiet_minutes', 0, 1440)}
            />
            <Row
              title={t('settings.nudge')}
              description={t('settings.nudgeHint')}
              control={number('nudge_hours', 1, 72)}
            />
            <Row
              title={t('settings.followupSms')}
              description={t('settings.followupSmsHint')}
              control={
                <Switch
                  checked={draft.followup_sms_enabled}
                  onChange={(value) => set('followup_sms_enabled', value)}
                />
              }
            />
            <Row
              title={t('settings.silent')}
              description={t('settings.silentHint')}
              control={number('silent_days', 1, 60)}
            />
          </Group>
          <Group title={t('settings.extra')}>
            <TextArea
              rows={4}
              value={draft.extra_instructions}
              placeholder={t('settings.extraPlaceholder')}
              onChange={(event) => set('extra_instructions', event.target.value)}
            />
            <span className="mt-1.5 text-[12px] text-secondary">{t('settings.extraHint')}</span>
          </Group>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-generic px-3 py-2.5">
            <span className="text-[13px]">{t('settings.aiKey')}</span>
            <Link to={branchPath(branchId, 'settings/ai')} onClick={onClose}>
              <Button size="s">{t('settings.aiKeyOpen')}</Button>
            </Link>
          </div>
        </div>
      )}
    </FormModal>
  );
}

/** Eski yozishmalarni olib kelish (prod `ws`) */
export function BackfillModal({ onClose }) {
  const { t } = useTranslation('marketing-social');
  const branchId = useBranchId();
  const { data, isLoading } = useSocialBackfill();
  const start = useStartSocialBackfill();
  const info = data?.data;
  const state = info?.state ?? null;
  const channels = info?.channels ?? {};
  const connected = ['instagram', 'messenger'].filter((channel) => channels[channel]);
  const canRun = connected.some((channel) => channels[channel] === 'ok');

  return (
    <FormModal
      title={t('backfill.title')}
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('backfill.close')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={!canRun}
            loading={start.isPending}
            onClick={() => start.mutate(undefined, { onError: (e) => toast.error(errorText(e)) })}
          >
            <Download size={16} />
            {state?.state === 'done' ? t('backfill.again') : t('backfill.start')}
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="flex flex-col gap-2">
          <span className="h-16 animate-pulse rounded-xl bg-generic" />
          <span className="h-16 animate-pulse rounded-xl bg-generic" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <span className="text-[13px] text-secondary">
            {t('backfill.intro', { days: info?.days ?? 30 })}
          </span>
          <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-[13px]">
            <li>{t('backfill.ruleOpen')}</li>
            <li>{t('backfill.ruleClosed')}</li>
            <li>{t('backfill.ruleAnswered')}</li>
          </ul>
          {connected.length === 0 && (
            <OutlinedAlert
              theme="info"
              message={t('status.noChannel')}
              action={
                <Link to={branchPath(branchId, BRANCH_PAGES.marketingConnect)} onClick={onClose}>
                  <Button size="s">{t('status.connect')}</Button>
                </Link>
              }
            />
          )}
          {connected.length > 0 && !canRun && (
            <OutlinedAlert
              theme="warning"
              title={t('backfill.noPermissionTitle')}
              message={t('backfill.noPermission')}
            />
          )}
          {state?.state === 'done' && (
            <span className="text-[13px] text-secondary">
              {t('backfill.done', { time: shortDate(state.finished_at) })}
            </span>
          )}
          {state?.result &&
            Object.entries(state.result).map(([channel, row]) => (
              <div
                key={channel}
                className="flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5"
              >
                <ChannelIcon channel={channel} size={16} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[13px] font-semibold">{t(`channels.${channel}`)}</span>
                  <span
                    className={cn(
                      'text-[13px]',
                      row.skipped || row.error ? 'text-text-warning' : 'text-secondary',
                    )}
                  >
                    {row.skipped
                      ? t('backfill.skippedNoPermission')
                      : row.error
                        ? t('backfill.channelError', { error: row.error })
                        : t('backfill.channelResult', row)}
                  </span>
                </div>
              </div>
            ))}
        </div>
      )}
    </FormModal>
  );
}

const emptyRule = () => ({
  keywords: [],
  reply_mode: 'template',
  reply_text: '',
  dm_text: '',
  open_lead: true,
  telegram_link: true,
  is_active: true,
});

/** Izoh avtomati qoidasi formasi */
function RuleForm({ rule, onBack }) {
  const { t } = useTranslation('marketing-social');
  const create = useCreateCommentRule();
  const update = useUpdateCommentRule();
  const [draft, setDraft] = useState(() =>
    rule
      ? {
          keywords: rule.keywords,
          reply_mode: rule.reply_mode,
          reply_text: rule.reply_text,
          dm_text: rule.dm_text,
          open_lead: rule.open_lead,
          telegram_link: rule.telegram_link,
          is_active: rule.is_active,
        }
      : emptyRule(),
  );
  const [word, setWord] = useState('');
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const ai = draft.reply_mode === 'ai';
  const empty = !ai && !draft.reply_text.trim() && !draft.dm_text.trim();
  const addWord = () => {
    const value = word.trim();
    if (value && !draft.keywords.includes(value)) set('keywords', [...draft.keywords, value]);
    setWord('');
  };
  const save = () => {
    const body = { ...draft, posts: [] };
    const options = { onSuccess: onBack, onError: (error) => toast.error(errorText(error)) };
    if (rule) update.mutate({ id: rule.id, ...body }, options);
    else create.mutate(body, options);
  };

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] text-text-brand hover:underline"
      >
        <ArrowLeft size={14} />
        {t('comments.back')}
      </button>
      <span className="text-[16px] font-semibold">
        {rule ? t('comments.editTitle') : t('comments.newTitle')}
      </span>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold">{t('comments.keywords')}</span>
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line px-2 py-1.5">
          {draft.keywords.map((keyword) => (
            <span
              key={keyword}
              className="inline-flex h-6 items-center gap-1 rounded-full bg-generic ps-2 pe-1 text-[12px]"
            >
              {keyword}
              <button
                type="button"
                aria-label={t('comments.removeKeyword')}
                onClick={() =>
                  set(
                    'keywords',
                    draft.keywords.filter((item) => item !== keyword),
                  )
                }
                className="flex size-4 items-center justify-center rounded-full hover:bg-generic-hover"
              >
                <X size={11} />
              </button>
            </span>
          ))}
          <input
            value={word}
            placeholder={t('comments.keywordsPlaceholder')}
            onChange={(event) => setWord(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addWord();
              }
            }}
            onBlur={addWord}
            className="h-7 min-w-[160px] flex-1 bg-transparent text-[13px] outline-none placeholder:text-hint"
          />
        </div>
        <span className="text-[12px] text-secondary">{t('comments.keywordsHint')}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold">{t('comments.replyMode')}</span>
        <SegmentedControl
          size="m"
          className="w-full [&>button]:flex-1"
          value={draft.reply_mode}
          onChange={(value) => set('reply_mode', value)}
          options={[
            { value: 'template', label: t('comments.replyModeTemplate') },
            { value: 'ai', label: t('comments.replyModeAi') },
          ]}
        />
        <span className="text-[12px] text-secondary">
          {ai ? t('comments.aiModeNote') : t('comments.replyModeHintTemplate')}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold">
          {ai ? t('comments.replyTextAi') : t('comments.replyText')}
        </span>
        <TextArea
          rows={2}
          value={draft.reply_text}
          placeholder={ai ? t('comments.replyPlaceholderAi') : t('comments.replyPlaceholder')}
          onChange={(event) => set('reply_text', event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold">
          {ai ? t('comments.dmTextOptional') : t('comments.dmText')}
        </span>
        <TextArea
          rows={3}
          value={draft.dm_text}
          placeholder={t('comments.dmPlaceholder')}
          onChange={(event) => set('dm_text', event.target.value)}
        />
      </div>
      <Row
        title={t('comments.openLead')}
        control={<Switch checked={draft.open_lead} onChange={(value) => set('open_lead', value)} />}
      />
      <Row
        title={t('comments.active')}
        control={<Switch checked={draft.is_active} onChange={(value) => set('is_active', value)} />}
      />
      {empty && <span className="text-[12px] text-text-warning">{t('comments.needOne')}</span>}
      <div className="flex justify-end gap-2">
        <Button variant="flat" size="l" onClick={onBack}>
          {t('common.cancel')}
        </Button>
        <Button
          variant="action"
          size="l"
          disabled={empty}
          loading={create.isPending || update.isPending}
          onClick={save}
        >
          {t('common.save')}
        </Button>
      </div>
    </div>
  );
}

/** Izoh avtomati (prod `bs`): qoidalar ro'yxati va formasi */
export function CommentsModal({ onClose }) {
  const { t } = useTranslation('marketing-social');
  const { data, isLoading } = useCommentRules();
  const update = useUpdateCommentRule();
  const remove = useDeleteCommentRule();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const rules = data?.data ?? [];

  return (
    <FormModal size="l" title={t('comments.title')} onClose={onClose}>
      {editing ? (
        <RuleForm rule={editing === 'new' ? null : editing} onBack={() => setEditing(null)} />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="grow text-[13px] text-secondary">{t('comments.intro')}</span>
            <Button variant="action" size="m" onClick={() => setEditing('new')}>
              <Plus size={14} />
              {t('comments.add')}
            </Button>
          </div>
          {isLoading ? (
            <span className="h-20 animate-pulse rounded-xl bg-generic" />
          ) : rules.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center">
              <span className="text-[14px] font-semibold">{t('comments.empty')}</span>
              <span className="text-[13px] text-secondary">{t('comments.emptyHint')}</span>
              <Button size="m" onClick={() => setEditing('new')}>
                {t('comments.addFirst')}
              </Button>
            </div>
          ) : (
            rules.map((rule) => (
              <div
                key={rule.id}
                className={cn(
                  'flex items-start gap-3 rounded-xl border border-line p-3',
                  !rule.is_active && 'opacity-55',
                )}
              >
                <div className="flex min-w-0 grow flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] text-secondary">{t('comments.allPosts')} ·</span>
                    {rule.keywords.length ? (
                      rule.keywords.map((keyword) => (
                        <span
                          key={keyword}
                          className="rounded-full bg-generic px-2 text-[12px] leading-5"
                        >
                          {keyword}
                        </span>
                      ))
                    ) : (
                      <span className="text-[12px]">{t('comments.anyComment')}</span>
                    )}
                  </div>
                  {rule.reply_mode === 'ai' && (
                    <span className="text-[12px]">
                      {t('comments.act.aiReply')}
                      {rule.reply_text
                        ? ` · ${t('comments.act.fallback', { text: rule.reply_text })}`
                        : ''}
                    </span>
                  )}
                  {rule.reply_mode !== 'ai' && rule.reply_text && (
                    <span className="text-[12px]">
                      {t('comments.act.reply')}: {rule.reply_text}
                    </span>
                  )}
                  {rule.dm_text && (
                    <span className="text-[12px]">
                      {t('comments.act.dm')}: {rule.dm_text}
                    </span>
                  )}
                  <span className="text-[12px] text-hint">{t('comments.neverFired')}</span>
                </div>
                <Switch
                  checked={rule.is_active}
                  title={rule.is_active ? t('comments.turnOff') : t('comments.turnOn')}
                  onChange={(value) => update.mutate({ id: rule.id, is_active: value })}
                />
                <Button
                  variant="flat"
                  size="s"
                  iconOnly
                  title={t('comments.menu.edit')}
                  aria-label={t('comments.menu.edit')}
                  onClick={() => setEditing(rule)}
                >
                  <Pencil size={14} />
                </Button>
                <Button
                  variant="flat-danger"
                  size="s"
                  iconOnly
                  title={t('comments.menu.delete')}
                  aria-label={t('comments.menu.delete')}
                  onClick={() => setDeleting(rule)}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))
          )}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('comments.deleteTitle')}
        message={t('comments.deleteMessage')}
        confirmText={t('comments.menu.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </FormModal>
  );
}
