import { ExternalLink, ImagePlus, RotateCw, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useAiText,
  useCreatePost,
  useDeletePost,
  usePost,
  usePostOptions,
  usePublishPost,
  useRemovePostMedia,
  useReorderPostMedia,
  useRetryPost,
  useUpdatePost,
} from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';
import { formatDateDot } from '@/utils/date';

import { NetworkIcon } from './NetworkIcon';
import {
  EDITABLE,
  GOALS,
  KINDS,
  NETWORKS,
  NETWORK_NAMES,
  STATUS_TONE,
  errorText,
  timeOf,
  toLocalInput,
} from './postUtils';

const ACCEPT = 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime';
const MAX_FILE = 50 * 1024 * 1024;
const TG_CAPTION = 1024;
const PLACEHOLDER = /\{([A-Z_]+)\}/g;

/** Mijoz tomonidagi tekshiruv (server ham tekshiradi) — prod `zn` */
function validate(t, form, mediaCount, maxText, mediaKinds) {
  const errors = [];
  if (!form.networks.length) errors.push(t('validation.noNetwork'));
  if (!form.text.trim() && mediaCount === 0) errors.push(t('validation.textOrMedia'));
  form.networks.forEach((network) => {
    const text = (form.network_texts[network] || form.text).trim();
    if (text.length > maxText[network]) {
      errors.push(t('validation.tooLong', { max: maxText[network], cur: text.length }));
    }
  });
  if (form.networks.includes('instagram')) {
    if (mediaCount === 0) errors.push(t('validation.igMedia'));
    if (form.kind === 'carousel' && (mediaCount < 2 || mediaCount > 10))
      errors.push(t('validation.igCarousel'));
    if (form.kind === 'reel' && !(mediaCount === 1 && mediaKinds[0] === 'video'))
      errors.push(t('validation.igReel'));
    if (form.kind === 'story' && mediaCount !== 1) errors.push(t('validation.igStory'));
  }
  if (form.kind === 'story' && form.networks.includes('facebook'))
    errors.push(t('validation.fbStory'));
  if (form.networks.includes('telegram') && mediaCount > 10)
    errors.push(t('validation.tgMediaMax'));
  if (form.networks.includes('youtube') && !(mediaCount === 1 && mediaKinds[0] === 'video'))
    errors.push(t('validation.ytVideo'));
  const unfilled = [...new Set([...form.text.matchAll(PLACEHOLDER)].map((match) => match[0]))];
  if (unfilled.length) errors.push(t('validation.placeholders', { names: unfilled.join(', ') }));
  return [...new Set(errors)];
}

const initialForm = (post, initialDate) => {
  if (post) {
    return {
      text: post.text,
      network_texts: post.network_texts ?? {},
      networks: post.networks,
      kind: post.kind,
      goal: post.goal ?? '',
      course_id: post.course_id ?? '',
      branch_id: post.branch_id ?? '',
      template_id: post.template_id ?? '',
      // Belgilangan vaqt hali kelmagan bo'lsa — "Sana-soat" rejimi
      when: post.scheduled_at && new Date(post.scheduled_at) > new Date() ? 'at' : 'now',
      at: post.scheduled_at ? toLocalInput(new Date(post.scheduled_at)) : '',
    };
  }
  const date = initialDate ? new Date(initialDate) : null;
  if (date) date.setHours(10, 0, 0, 0);
  return {
    text: '',
    network_texts: {},
    networks: [],
    kind: 'post',
    goal: '',
    course_id: '',
    branch_id: '',
    template_id: '',
    when: date && date > new Date() ? 'at' : 'now',
    at: date ? toLocalInput(date) : '',
  };
};

/** Joylangan / joylanayotgan post: har tarmoq natijasi (prod `xn`) */
function PostResults({ post }) {
  const { t } = useTranslation('marketing-posts');
  const retry = useRetryPost();
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold">{t('result.title')}</span>
      {post.networks.map((network) => {
        const target = post.targets.find((item) => item.network === network);
        const status = target?.status ?? (post.status === 'scheduled' ? null : 'pending');
        return (
          <div
            key={network}
            className="flex flex-col gap-1 rounded-xl border border-line px-3 py-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <NetworkIcon network={network} size={16} />
              <span className="text-[13px] font-medium">{NETWORK_NAMES[network]}</span>
              {status && (
                <Badge
                  tone={
                    status === 'published' ? 'success' : status === 'failed' ? 'danger' : 'info'
                  }
                >
                  {t(`target.${status}`)}
                </Badge>
              )}
              <span className="ms-auto flex gap-1">
                {target?.external_url && (
                  <a
                    href={target.external_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] text-text-brand hover:underline"
                  >
                    {t('result.open')}
                    <ExternalLink size={12} />
                  </a>
                )}
                {status === 'failed' && (
                  <Button
                    size="s"
                    loading={retry.isPending && retry.variables?.network === network}
                    onClick={() =>
                      retry.mutate(
                        { id: post.id, network },
                        { onError: (error) => toast.error(errorText(error)) },
                      )
                    }
                  >
                    <RotateCw size={12} />
                    {t('result.retry')}
                  </Button>
                )}
              </span>
            </div>
            {target?.error && (
              <span className="text-[12px] break-words text-text-danger">{target.error}</span>
            )}
            {target?.published_at && (
              <span className="text-[12px] text-hint">
                {formatDateDot(new Date(target.published_at))}{' '}
                {timeOf(new Date(target.published_at))}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Hali yuklanmagan fayl ko'rinishi (rasm — data URL orqali) */
function PendingPreview({ file }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file.type.startsWith('image')) return undefined;
    let alive = true;
    const reader = new FileReader();
    reader.onload = () => alive && setUrl(reader.result);
    reader.readAsDataURL(file);
    return () => {
      alive = false;
    };
  }, [file]);
  if (!url) {
    return (
      <span className="flex size-full items-center justify-center p-1 text-center text-[11px] break-all text-secondary">
        {file.name}
      </span>
    );
  }
  return <img src={url} alt="" className="size-full object-cover" />;
}

/** Media: yuklash, ko'rish, olib tashlash va tartiblash (sudrab) */
function MediaBox({ saved, pending, disabled, onAdd, onRemoveSaved, onRemovePending, onReorder }) {
  const { t } = useTranslation('marketing-posts');
  const input = useRef(null);
  const [dragId, setDragId] = useState(null);
  const total = saved.length + pending.length;

  const pick = (files) => {
    const list = [...files];
    const bad = list.filter(
      (file) => !ACCEPT.split(',').includes(file.type) || file.size > MAX_FILE,
    );
    if (bad.length) toast.error(t('media.uploadFailed'), bad.map((file) => file.name).join(', '));
    const good = list.filter((file) => !bad.includes(file));
    if (good.length) onAdd(good);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold">
          {t('media.title')}
          {total > 0 && (
            <span className="ms-1 text-secondary">{t('media.count', { count: total })}</span>
          )}
        </span>
        {!disabled && (
          <Button size="m" onClick={() => input.current?.click()}>
            <Upload size={14} />
            {t('media.upload')}
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(event) => {
            pick(event.target.files);
            event.target.value = '';
          }}
        />
      </div>
      {total === 0 ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (!disabled) pick(event.dataTransfer.files);
          }}
          className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-line-hover px-4 py-6 text-center hover:bg-simple-hover"
        >
          <ImagePlus size={20} className="text-hint" />
          <span className="text-[13px]">{t('media.empty')}</span>
          <span className="text-[12px] text-hint">{t('media.emptyHint')}</span>
        </button>
      ) : (
        <>
          <div
            className="grid grid-cols-4 gap-2 sm:grid-cols-5"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (!disabled && event.dataTransfer.files.length) pick(event.dataTransfer.files);
            }}
          >
            {saved.map((item) => (
              <div
                key={item.id}
                draggable={!disabled}
                onDragStart={() => setDragId(item.id)}
                onDragEnd={() => setDragId(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.stopPropagation();
                  if (!dragId || dragId === item.id) return;
                  const ids = saved.map((media) => media.id).filter((id) => id !== dragId);
                  ids.splice(ids.indexOf(item.id), 0, dragId);
                  onReorder(ids);
                }}
                className={cn(
                  'group relative aspect-square overflow-hidden rounded-lg bg-generic',
                  dragId === item.id && 'opacity-50',
                )}
              >
                {item.kind === 'video' ? (
                  <video src={item.url} className="size-full object-cover" muted />
                ) : (
                  <img src={item.url} alt="" className="size-full object-cover" />
                )}
                {!disabled && (
                  <button
                    type="button"
                    title={t('media.remove')}
                    aria-label={t('media.remove')}
                    onClick={() => onRemoveSaved(item.id)}
                    className="absolute end-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            ))}
            {pending.map((file, index) => (
              <div
                key={`${file.name}-${file.lastModified}-${file.size}`}
                className="group relative aspect-square overflow-hidden rounded-lg bg-generic"
              >
                <PendingPreview file={file} />
                <button
                  type="button"
                  title={t('media.remove')}
                  aria-label={t('media.remove')}
                  onClick={() => onRemovePending(index)}
                  className="absolute end-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
          {saved.length > 1 && !disabled && (
            <span className="text-[12px] text-hint">{t('media.reorderHint')}</span>
          )}
        </>
      )}
    </div>
  );
}

/** Post oynasi — yangi post yoki mavjudini ko'rish / tahrirlash (prod `$n`) */
export function PostEditor({ postId, initialDate, bestTime, onClose, onCreated }) {
  const { t } = useTranslation('marketing-posts');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { data: postData, isLoading } = usePost(postId);
  const post = postData?.data;
  if (postId && (isLoading || !post)) {
    return (
      <FormModal size="l" title={t('editor.titleEdit', { code: '…' })} onClose={onClose}>
        <span className="block h-64 animate-pulse rounded-xl bg-generic" />
      </FormModal>
    );
  }
  return (
    <EditorForm
      key={post?.id ?? 'new'}
      post={post}
      initialDate={initialDate}
      bestTime={bestTime}
      onClose={onClose}
      onCreated={onCreated}
      goConnect={() => navigate(branchPath(branchId, BRANCH_PAGES.marketingConnect))}
    />
  );
}

function EditorForm({ post, initialDate, bestTime, onClose, onCreated, goConnect }) {
  const { t } = useTranslation('marketing-posts');
  const { data: optionsData, isError: optionsError } = usePostOptions();
  const options = optionsData?.data;
  const create = useCreatePost();
  const update = useUpdatePost();
  const publish = usePublishPost();
  const remove = useDeletePost();
  const removeMedia = useRemovePostMedia();
  const reorder = useReorderPostMedia();
  const ai = useAiText();

  const [form, setForm] = useState(() => initialForm(post, initialDate));
  // Oyna ochilgan payt — "o'tgan vaqt" ogohlantirishi shunga nisbatan
  const [openedAt] = useState(Date.now);
  const [textTab, setTextTab] = useState('common');
  const [pending, setPending] = useState([]);
  const [errors, setErrors] = useState([]);
  const [replacing, setReplacing] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const editable = !post || EDITABLE.includes(post.status);
  const saved = post?.media ?? [];
  const mediaCount = saved.length + pending.length;
  const mediaKinds = [
    ...saved.map((item) => item.kind),
    ...pending.map((file) => (file.type.startsWith('video') ? 'video' : 'image')),
  ];
  const maxText = options?.max_text ?? {
    instagram: 2200,
    telegram: 4096,
    facebook: 63206,
    youtube: 5100,
  };
  const accounts = options?.accounts ?? [];
  const busy = create.isPending || update.isPending || publish.isPending;
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));

  const activeText = textTab === 'common' ? form.text : (form.network_texts[textTab] ?? '');
  const setActiveText = (value) =>
    textTab === 'common'
      ? set({ text: value })
      : set({ network_texts: { ...form.network_texts, [textTab]: value } });
  const activeMax =
    textTab === 'common'
      ? Math.min(
          ...(form.networks.length ? form.networks : NETWORKS).map((network) => maxText[network]),
        )
      : maxText[textTab];

  const toggleNetwork = (network, checked) => {
    const networks = checked
      ? NETWORKS.filter((item) => item === network || form.networks.includes(item))
      : form.networks.filter((item) => item !== network);
    set({ networks });
    if (!checked && textTab === network) setTextTab('common');
  };

  const applyTemplate = (id) => {
    const template = options?.templates.find((item) => item.id === id);
    if (!template) {
      set({ template_id: '' });
      return;
    }
    if (form.text.trim() && form.text.trim() !== template.text_template.trim()) {
      setReplacing(template);
      return;
    }
    set({
      template_id: id,
      text: template.text_template,
      networks: form.networks.length ? form.networks : template.networks,
    });
  };

  /** Ma'lumotlar bazaga: yangi bo'lsa yaratiladi, aks holda yangilanadi. Post id qaytadi */
  const persist = async () => {
    const body = {
      text: form.text,
      network_texts: Object.fromEntries(
        Object.entries(form.network_texts).filter(
          ([network, value]) => form.networks.includes(network) && value.trim(),
        ),
      ),
      networks: form.networks,
      kind: form.kind,
      goal: form.goal || null,
      course_id: form.course_id || null,
      branch_id: form.branch_id || null,
      template_id: form.template_id || null,
      scheduled_at: form.when === 'at' && form.at ? new Date(form.at).toISOString() : null,
      media: pending,
    };
    const response = post
      ? await update.mutateAsync({ id: post.id, ...body })
      : await create.mutateAsync(body);
    setPending([]);
    if (!post) onCreated?.(response.data.id);
    return response.data.id;
  };

  const saveDraft = async () => {
    try {
      await persist();
      toast.success(t('editor.savedDraft'));
    } catch (error) {
      toast.error(errorText(error) ?? t('errors.generic'));
    }
  };

  const submit = async () => {
    const found = validate(t, form, mediaCount, maxText, mediaKinds);
    if (form.when === 'at' && !form.at) found.push(t('editor.pickTime'));
    setErrors(found);
    if (found.length) {
      toast.error(t('editor.fixErrorsFirst'));
      return;
    }
    try {
      const id = await persist();
      const at = form.when === 'at' && form.at ? new Date(form.at) : null;
      const response = await publish.mutateAsync({
        id,
        scheduled_at: at && at > new Date() ? at.toISOString() : null,
      });
      toast.success(response.message);
      onClose();
    } catch (error) {
      const details = error.response?.data?.errors?.publish;
      if (Array.isArray(details)) setErrors(details);
      toast.error(errorText(error) ?? t('errors.generic'));
    }
  };

  const writeWithAi = () =>
    ai.mutate(
      { goal: form.goal || null, course: form.course_id || null, branch: form.branch_id || null },
      {
        onSuccess: (response) => setActiveText(response.data?.text ?? activeText),
        onError: (error) => toast.error(t('ai.textFailed'), errorText(error)),
      },
    );

  const atDate = form.at ? new Date(form.at) : null;
  const scheduling = form.when === 'at' && atDate && atDate.getTime() > openedAt;
  const title = post ? t('editor.titleEdit', { code: post.code }) : t('editor.titleNew');
  const templates = options?.templates ?? [];

  const footer = (
    <div className="flex flex-wrap items-center gap-2">
      {post && (
        <Button variant="flat-danger" size="l" onClick={() => setDeleting(true)}>
          <Trash2 size={14} />
          {t('editor.delete')}
        </Button>
      )}
      <span className="ms-auto flex flex-wrap gap-2">
        {editable ? (
          <>
            <Button
              size="l"
              disabled={busy}
              loading={create.isPending || update.isPending}
              onClick={saveDraft}
            >
              {t('editor.draft')}
            </Button>
            <Button
              variant="action"
              size="l"
              loading={publish.isPending}
              disabled={busy}
              onClick={submit}
            >
              {scheduling ? t('editor.schedule') : t('editor.publish')}
            </Button>
          </>
        ) : (
          <Button size="l" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        )}
      </span>
    </div>
  );

  return (
    <FormModal
      size="xl"
      title={title}
      titleExtra={
        post && <Badge tone={STATUS_TONE[post.status]}>{t(`status.${post.status}`)}</Badge>
      }
      onClose={onClose}
      footer={footer}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          {errors.length > 0 && (
            <div className="flex flex-col gap-1 rounded-xl bg-tone-danger-bg px-3 py-2 text-[13px] text-text-danger">
              {errors.map((error) => (
                <span key={error}>• {error}</span>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={t('fields.template')}>
              <Select
                size="l"
                value={form.template_id}
                disabled={!editable}
                onChange={applyTemplate}
                options={[
                  { value: '', label: t('editor.noTemplate') },
                  ...templates.map((item) => ({ value: item.id, label: item.name })),
                ]}
              />
            </FormField>
            <FormField label={t('fields.kind')}>
              <Select
                size="l"
                value={form.kind}
                disabled={!editable}
                onChange={(value) => set({ kind: value })}
                options={KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))}
              />
            </FormField>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold">
                {textTab === 'common'
                  ? t('editor.text')
                  : t('editor.networkText', { network: NETWORK_NAMES[textTab] })}
              </span>
              {form.networks.length > 1 && (
                <span className="ms-auto flex flex-wrap gap-1">
                  {['common', ...form.networks].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTextTab(key)}
                      title={key === 'common' ? t('editor.backToCommon') : t('networks.customText')}
                      className={cn(
                        'flex h-7 items-center gap-1 rounded-lg px-2 text-[12px]',
                        textTab === key
                          ? 'bg-selection text-text-brand'
                          : 'text-secondary hover:bg-hover',
                      )}
                    >
                      {key === 'common' ? (
                        t('editor.text')
                      ) : (
                        <NetworkIcon network={key} size={13} />
                      )}
                      {key !== 'common' && form.network_texts[key]?.trim() && (
                        <span className="size-1.5 rounded-full bg-text-brand" />
                      )}
                    </button>
                  ))}
                </span>
              )}
            </div>
            <TextArea
              rows={9}
              value={activeText}
              disabled={!editable}
              placeholder={
                textTab === 'common'
                  ? t('editor.textPlaceholder')
                  : t('editor.networkTextPlaceholder')
              }
              onChange={(event) => setActiveText(event.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span
                className={cn(
                  'tabular-nums',
                  activeText.length > activeMax ? 'text-text-danger' : 'text-hint',
                )}
              >
                {activeText.length} / {activeMax}
              </span>
              {form.networks.includes('telegram') &&
                mediaCount > 0 &&
                form.text.length > TG_CAPTION && (
                  <span className="text-text-warning">
                    {t('editor.telegramCaptionSplit', { n: TG_CAPTION })}
                  </span>
                )}
            </div>
          </div>

          {editable && (
            <div className="flex flex-col gap-2 rounded-xl bg-generic p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <Select
                  size="m"
                  value={form.goal}
                  onChange={(value) => set({ goal: value })}
                  options={[
                    { value: '', label: t('ai.noGoal') },
                    ...GOALS.map((value) => ({ value, label: t(`goals.${value}`) })),
                  ]}
                />
                <Select
                  size="m"
                  value={form.course_id}
                  onChange={(value) => set({ course_id: value })}
                  options={[
                    { value: '', label: t('ai.noCourse') },
                    ...(options?.courses ?? []).map((item) => ({
                      value: item.id,
                      label: item.name,
                    })),
                  ]}
                />
                <Select
                  size="m"
                  value={form.branch_id}
                  onChange={(value) => set({ branch_id: value })}
                  options={[
                    { value: '', label: t('ai.noBranch') },
                    ...(options?.branches ?? []).map((item) => ({
                      value: item.id,
                      label: item.name,
                    })),
                  ]}
                />
              </div>
              <div>
                <Button
                  variant="outlined-action"
                  size="m"
                  loading={ai.isPending}
                  onClick={writeWithAi}
                >
                  <Sparkles size={14} />
                  {t('ai.write')}
                </Button>
              </div>
            </div>
          )}

          <MediaBox
            saved={saved}
            pending={pending}
            disabled={!editable}
            onAdd={(files) =>
              setPending((current) => [...current, ...files].slice(0, 10 - saved.length))
            }
            onRemovePending={(index) =>
              setPending((current) => current.filter((_, i) => i !== index))
            }
            onRemoveSaved={(mediaId) =>
              removeMedia.mutate(
                { id: post.id, mediaId },
                { onError: (error) => toast.error(errorText(error)) },
              )
            }
            onReorder={(ids) =>
              reorder.mutate(
                { id: post.id, ids },
                { onError: (error) => toast.error(errorText(error)) },
              )
            }
          />
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">{t('editor.networks')}</span>
            {optionsError && (
              <span className="text-[12px] text-text-danger">{t('editor.optionsFailed')}</span>
            )}
            {NETWORKS.map((network) => {
              const account = accounts.find((item) => item.network === network);
              const connected = account?.connected;
              return (
                <div
                  key={network}
                  className="flex items-center gap-2 rounded-xl border border-line px-3 py-2"
                >
                  <Checkbox
                    checked={form.networks.includes(network)}
                    disabled={!editable || (!connected && !form.networks.includes(network))}
                    onChange={(checked) => toggleNetwork(network, checked)}
                    aria-label={NETWORK_NAMES[network]}
                  />
                  <NetworkIcon network={network} size={16} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[13px] font-medium">{NETWORK_NAMES[network]}</span>
                    <span className="truncate text-[12px] text-hint">
                      {connected ? account.name : t('networks.notConnected')}
                    </span>
                  </span>
                  {!connected && (
                    <Button variant="flat-action" size="s" onClick={goConnect}>
                      {t('networks.connect')}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          {editable && (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold">{t('editor.when')}</span>
              <SegmentedControl
                value={form.when}
                onChange={(value) => set({ when: value })}
                options={[
                  { value: 'now', label: t('time.now') },
                  { value: 'at', label: t('time.at') },
                ]}
              />
              {form.when === 'at' && (
                <>
                  <TextInput
                    size="l"
                    type="datetime-local"
                    value={form.at}
                    onChange={(event) => set({ at: event.target.value })}
                  />
                  {atDate && atDate.getTime() <= openedAt && (
                    <span className="text-[12px] text-text-warning">{t('time.pastNow')}</span>
                  )}
                </>
              )}
              <span className="text-[12px] text-hint">
                {bestTime
                  ? t('time.best', { hour: String(bestTime.hour).padStart(2, '0') })
                  : t('time.noBest')}
              </span>
            </div>
          )}

          {post && !EDITABLE.includes(post.status) && <PostResults post={post} />}
          {post?.status === 'failed' && <PostResults post={post} />}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(replacing)}
        title={t('editor.replaceTextTitle')}
        message={replacing ? t('editor.replaceTextMessage', { name: replacing.name }) : ''}
        confirmText={t('editor.replaceTextConfirm')}
        onClose={() => setReplacing(null)}
        onConfirm={() => {
          set({
            template_id: replacing.id,
            text: replacing.text_template,
            networks: form.networks.length ? form.networks : replacing.networks,
          });
          setReplacing(null);
        }}
      />
      <ConfirmDialog
        open={deleting}
        danger
        title={t('editor.deleteTitle')}
        message={t('editor.deleteConfirm')}
        confirmText={t('editor.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(false)}
        onConfirm={() =>
          remove.mutate(post.id, {
            onSuccess: () => {
              setDeleting(false);
              onClose();
            },
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </FormModal>
  );
}
