/** Havola manzili turlari (prod LinksPage `Se`) */
export const TARGET_KINDS = ['telegram_bot', 'website_form', 'landing', 'instagram', 'url'];

/** "https://www.site.uz/path/" → "site.uz/path" */
export function shortHost(value) {
  try {
    const url = new URL(value.includes('://') ? value : `https://${value}`);
    return `${url.host.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}`;
  } catch {
    return value;
  }
}

/** Matnni buferga nusxalash (clipboard API bo'lmasa — textarea orqali) */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
}
