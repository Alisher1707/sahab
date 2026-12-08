import { ArrowRight, ChevronDown, FileText, Globe, Link2, Send } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Chips } from '@/components/ui/Chips';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useCreateLink, useLinkOptions, useUpdateLink } from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';

import { InstagramIcon } from './BrandIcons';
import { shortHost, TARGET_KINDS } from './linkUtils';

const TARGET_ICONS = { telegram_bot: Send, website_form: FileText, landing: Globe, url: Link2 };

/** Havola manzili turi ikonkasi (prod `re`) */
export function TargetIcon({ kind, size = 16, className }) {
  if (kind === 'instagram') return <InstagramIcon size={size} className={className} />;
  const Icon = TARGET_ICONS[kind] ?? Link2;
  return <Icon size={size} className={className} />;
}

const NONE = '';

function StepTitle({ index, title, hint }) {
  return (
    <span className="flex min-w-0 items-start gap-2">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white">
        {index}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[15px] leading-5 font-semibold text-primary">{title}</span>
        <span className="text-[12px] leading-4 text-secondary">{hint}</span>
      </span>
    </span>
  );
}

const Note = ({ text, warning }) => (
  <span className={cn('text-[12px] leading-4', warning ? 'text-text-warning' : 'text-secondary')}>
    {text}
  </span>
);

const kindOf = (value) => (TARGET_KINDS.includes(value) ? value : 'url');

/**
 * Havola yaratish / tahrirlash (prod LinksPage `jt`): 1) nomi va joylashuvi, 2) qayerga
 * olib borishi, 3) qo'shimcha — manba, filial, kampaniya va e'lon.
 */
export function LinkFormModal({ link, defaults, onClose, onSaved }) {
  const { t } = useTranslation('marketing');
  const { data: optionsData, isLoading } = useLinkOptions();
  const options = optionsData?.data;
  const create = useCreateLink();
  const update = useUpdateLink();

  const [name, setName] = useState(link?.name ?? '');
  const [placement, setPlacement] = useState(link?.placement ?? 'banner');
  const [note, setNote] = useState(link?.placement_note ?? '');
  const [kind, setKind] = useState(link ? kindOf(link.target_kind) : 'telegram_bot');
  const [url, setUrl] = useState(link?.target_url ?? '');
  const [bot, setBot] = useState(link?.bot ?? NONE);
  const [form, setForm] = useState(link?.website_form ?? NONE);
  const [source, setSource] = useState(link?.source ?? NONE);
  const [branch, setBranch] = useState(link?.branch ?? NONE);
  const [campaign, setCampaign] = useState(link?.campaign ?? defaults?.campaign ?? NONE);
  const [ad, setAd] = useState(link?.ad ?? NONE);
  const [active, setActive] = useState(link?.is_active ?? true);
  const [adTouched, setAdTouched] = useState(false);
  const [extraOpen, setExtraOpen] = useState(
    Boolean(link?.source || link?.branch || link?.campaign || defaults?.campaign),
  );
  const [submitted, setSubmitted] = useState(false);

  const campaignList = options?.campaigns ?? [];
  const campaigns =
    !link?.campaign || campaignList.some((c) => c.id === link.campaign)
      ? campaignList
      : [{ id: link.campaign, name: link.campaign_name || link.campaign }, ...campaignList];

  const ads = (() => {
    if (!campaign) return [];
    const list = (options?.ads ?? []).filter((item) => item.campaign === campaign);
    if (link?.ad && link.campaign === campaign && !list.some((item) => item.id === link.ad)) {
      list.unshift({ id: link.ad, name: link.ad_name || link.ad, campaign });
    }
    return list;
  })();

  const bots = options?.bots ?? [];
  const forms = options?.forms ?? [];
  const formId = form || (forms.length === 1 ? forms[0].id : NONE);
  const urlMissing = kind === 'url' && !url.trim();
  const formMissing = kind === 'website_form' && forms.length > 1 && !form;
  const pending = create.isPending || update.isPending;

  const submit = () => {
    setSubmitted(true);
    if (!name.trim() || urlMissing || formMissing) return;
    const body = {
      name: name.trim(),
      placement,
      placement_note: note.trim(),
      target_kind: kind,
      target_url: kind === 'url' || kind === 'instagram' ? url.trim() : '',
      bot: (kind === 'telegram_bot' && bot) || null,
      website_form: (kind === 'website_form' && formId) || null,
      source: source || null,
      branch: branch || null,
      campaign: campaign || null,
    };
    if (!link || adTouched) body.ad = campaign && ads.some((item) => item.id === ad) ? ad : null;
    const done = (response) => {
      onSaved?.(response.data);
      onClose();
    };
    const fail = (error) => toast.error(error.response?.data?.message ?? error.message);
    if (link)
      update.mutate(
        { id: link.id, ...body, is_active: active },
        { onSuccess: done, onError: fail },
      );
    else create.mutate(body, { onSuccess: done, onError: fail });
  };

  const pickList = (list) => [
    { value: NONE, label: t('links.form.none') },
    ...(list ?? []).map((item) => ({ value: item.id, label: item.name })),
  ];

  const selectedBot = bot ? bots.find((b) => b.id === bot) : bots.length === 1 ? bots[0] : null;
  const selectedForm = forms.find((f) => f.id === formId);
  const kindTitle = t(`links.carrier.${kind}.title`);
  const botName = (b) => (b.username ? `@${b.username}` : b.name);
  const summaryTarget =
    kind === 'telegram_bot'
      ? selectedBot
        ? botName(selectedBot)
        : bots.length
          ? t('links.summary.mainBot')
          : ''
      : kind === 'website_form'
        ? (selectedForm?.name ?? '')
        : kind === 'landing'
          ? options?.landing_url
            ? shortHost(options.landing_url)
            : ''
          : kind === 'instagram'
            ? url.trim()
              ? shortHost(url.trim())
              : t('links.summary.connectedProfile')
            : url.trim()
              ? shortHost(url.trim())
              : '';
  const placementText =
    options?.placements.find((p) => p.value === placement)?.label ?? t('links.form.placement');

  let targetDetail = null;
  if (kind === 'telegram_bot') {
    if (options && !bots.length) targetDetail = <Note warning text={t('links.form.noBots')} />;
    else if (bots.length > 1) {
      targetDetail = (
        <FormField label={t('links.form.bot')}>
          <Select
            size="l"
            value={bot}
            onChange={setBot}
            options={[
              { value: NONE, label: t('links.form.botDefault') },
              ...bots.map((b) => ({
                value: b.id,
                label: b.username ? `${b.name} · @${b.username}` : b.name,
              })),
            ]}
          />
        </FormField>
      );
    } else if (selectedBot) {
      targetDetail = <Note text={t('links.form.viaBot', { name: botName(selectedBot) })} />;
    }
  } else if (kind === 'website_form') {
    if (options && !forms.length) targetDetail = <Note warning text={t('links.form.noForms')} />;
    else if (forms.length > 1) {
      targetDetail = (
        <FormField
          label={t('links.form.form')}
          error={submitted && formMissing ? t('links.form.formRequired') : undefined}
        >
          <Select
            size="l"
            value={form}
            onChange={setForm}
            placeholder={t('links.form.formPlaceholder')}
            invalid={submitted && formMissing}
            options={forms.map((f) => ({ value: f.id, label: f.name }))}
          />
        </FormField>
      );
    } else if (selectedForm) {
      targetDetail = <Note text={t('links.form.viaForm', { name: selectedForm.name })} />;
    }
  } else if (kind === 'landing') {
    targetDetail = options?.landing_url ? (
      <Note text={t('links.form.landing', { url: options.landing_url })} />
    ) : (
      <Note warning text={t('links.form.landingMissing')} />
    );
  } else {
    targetDetail = (
      <div className="flex flex-col gap-1">
        <FormField
          label={t(kind === 'instagram' ? 'links.form.instagram' : 'links.form.url')}
          error={submitted && urlMissing ? t('links.form.urlRequired') : undefined}
        >
          <TextInput
            size="l"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={t('links.form.urlPlaceholder')}
            invalid={submitted && urlMissing}
          />
        </FormField>
        {kind === 'instagram' && <Note text={t('links.form.instagramHint')} />}
      </div>
    );
  }

  const extraCount = [source, branch, campaign].filter(Boolean).length;

  return (
    <FormModal
      size="l"
      title={t(link ? 'links.editTitle' : 'links.createTitle')}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-xl bg-generic px-3 py-2">
            <span className="text-[12px] text-secondary">
              {note.trim() ? `${placementText} · ${note.trim()}` : placementText}
            </span>
            <ArrowRight size={12} className="shrink-0 text-hint" />
            <span className="flex min-w-0 items-center gap-1.5">
              <TargetIcon kind={kind} size={13} className="shrink-0 text-secondary" />
              <span className="truncate text-[12px] font-semibold text-primary">
                {summaryTarget ? `${kindTitle} · ${summaryTarget}` : kindTitle}
              </span>
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="flat" size="l" className="text-primary" onClick={onClose}>
              {t('links.form.cancel')}
            </Button>
            <Button
              variant="action"
              size="l"
              loading={pending}
              disabled={isLoading}
              onClick={submit}
            >
              {t(link ? 'links.form.save' : 'links.form.create')}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <StepTitle index={1} title={t('links.step.name')} hint={t('links.step.nameHint')} />
          <FormField
            label={t('links.form.name')}
            error={submitted && !name.trim() ? t('links.form.required') : undefined}
          >
            <TextInput
              size="l"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('links.form.namePlaceholder')}
              invalid={submitted && !name.trim()}
            />
          </FormField>
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] text-secondary">{t('links.form.placement')}</span>
            <Chips
              value={placement}
              onChange={setPlacement}
              items={(options?.placements ?? []).map((p) => ({ value: p.value, label: p.label }))}
            />
          </div>
          <FormField label={t('links.form.placementNote')}>
            <TextInput
              size="l"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('links.form.placementNotePlaceholder')}
            />
          </FormField>
        </section>

        <section className="flex flex-col gap-3">
          <StepTitle index={2} title={t('links.form.target')} hint={t('links.step.targetHint')} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {TARGET_KINDS.map((value) => {
              const selected = kind === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setKind(value)}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-xl border px-2.5 py-2.5 text-start transition-colors',
                    selected ? 'border-line-brand bg-selection' : 'border-line hover:bg-generic',
                  )}
                >
                  <TargetIcon
                    kind={value}
                    size={18}
                    className={selected ? 'text-text-brand' : 'text-secondary'}
                  />
                  <span className="text-[13px] font-medium text-primary">
                    {t(`links.carrier.${value}.title`)}
                  </span>
                  <span className="text-[12px] leading-tight text-secondary">
                    {t(`links.carrier.${value}.hint`)}
                  </span>
                </button>
              );
            })}
          </div>
          {targetDetail}
        </section>

        <section className="flex flex-col gap-3">
          <button
            type="button"
            aria-expanded={extraOpen}
            onClick={() => setExtraOpen((value) => !value)}
            className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-start transition-colors hover:bg-generic"
          >
            <StepTitle
              index={3}
              title={t('links.step.extra')}
              hint={
                !extraOpen && extraCount
                  ? t('links.step.extraCount', { count: extraCount })
                  : t('links.step.extraHint')
              }
            />
            <ChevronDown
              size={14}
              className={cn(
                'ms-auto shrink-0 text-hint transition-transform',
                extraOpen && 'rotate-180',
              )}
            />
          </button>
          {extraOpen && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label={t('links.form.source')}>
                <Select
                  size="l"
                  value={source}
                  onChange={setSource}
                  options={pickList(options?.sources)}
                />
              </FormField>
              <FormField label={t('links.form.branch')}>
                <Select
                  size="l"
                  value={branch}
                  onChange={setBranch}
                  options={pickList(options?.branches)}
                />
              </FormField>
              <FormField label={t('links.form.campaign')}>
                <Select
                  size="l"
                  value={campaign}
                  onChange={(value) => {
                    setCampaign(value);
                    setAd(NONE);
                    setAdTouched(true);
                  }}
                  options={pickList(campaigns)}
                />
              </FormField>
              {ads.length > 0 && (
                <FormField label={t('links.form.ad')}>
                  <Select
                    size="l"
                    value={ad}
                    onChange={(value) => {
                      setAd(value);
                      setAdTouched(true);
                    }}
                    options={pickList(ads)}
                  />
                </FormField>
              )}
              <span className="text-[12px] text-hint sm:col-span-2">
                {t('links.form.sourceHint')}
              </span>
            </div>
          )}
        </section>

        {link && (
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-primary">
            <Switch checked={active} onChange={setActive} />
            {t('links.form.active')}
          </label>
        )}
      </div>
    </FormModal>
  );
}
