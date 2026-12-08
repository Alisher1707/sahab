/**
 * Kvitansiyani chop etish (prod J / Ue): yashirin iframe ichida alohida HTML hujjat ochiladi va
 * brauzer chop etish oynasi chaqiriladi. Qog'oz hujjati bo'lgani uchun ranglar shu yerda —
 * ilova mavzusiga bog'liq emas (prod'dagi kabi oq fon, qora matn).
 */
const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const absoluteUrl = (url) => (url ? new URL(url, window.location.origin).href : '');

let activeFrame = null;

function removeFrame(frame) {
  frame?.remove();
  if (activeFrame === frame) activeFrame = null;
}

function printHtml(html) {
  removeFrame(activeFrame);
  const frame = document.createElement('iframe');
  activeFrame = frame;
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText =
    'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
  frame.addEventListener(
    'load',
    () => {
      const win = frame.contentWindow;
      if (!win || activeFrame !== frame) return;
      win.addEventListener('afterprint', () => setTimeout(() => removeFrame(frame)), {
        once: true,
      });
      try {
        win.focus();
        win.print();
      } catch {
        removeFrame(frame);
      }
    },
    { once: true },
  );
  frame.srcdoc = html;
  document.body.appendChild(frame);
}

/**
 * rows: [{ label, value, bold? }], header: { logoUrl, orgName, branchName, optionalText }
 */
export function printReceipt({ id, rows, header }) {
  const logo = header.logoUrl
    ? `<img class="org-logo" src="${escapeHtml(absoluteUrl(header.logoUrl))}" alt="" onerror="this.remove()" />`
    : '';
  const name = header.orgName ? `<div class="org-name">${escapeHtml(header.orgName)}</div>` : '';
  const branch = header.branchName
    ? `<div class="org-branch">${escapeHtml(header.branchName)}</div>`
    : '';
  const optional = header.optionalText
    ? `<div class="optional-text">${escapeHtml(header.optionalText)}</div>`
    : '';
  const body = rows
    .map(
      (row) => `
      <div class="row">
        <span class="label">${escapeHtml(row.label)}:</span>
        <span class="value${row.bold ? ' bold' : ''}">${escapeHtml(row.value)}</span>
      </div>`,
    )
    .join('');

  printHtml(`<!doctype html>
<html>
  <head>
    <title>Kvitansiya #${escapeHtml(id)}</title>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      @page { size: auto; margin: 4mm; }
      body { font-family: system-ui, -apple-system, sans-serif; padding: 6px; background: #fff; color: #111; }
      .receipt { max-width: 320px; margin: 0 auto; border-radius: 12px; overflow: hidden; }
      .org-header { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 16px; background: #f9fafb; }
      .org-logo { width: 40px; height: 40px; object-fit: contain; border-radius: 8px; }
      .org-name { font-size: 14px; font-weight: 600; text-align: center; }
      .org-branch { font-size: 11px; color: #6b7280; text-align: center; }
      .optional-text { font-size: 11px; color: #374151; text-align: center; }
      .row { display: flex; justify-content: space-between; align-items: center; padding: 6px 16px; }
      .label { color: #6b7280; font-size: 14px; font-weight: 600; }
      .value { font-size: 12px; font-weight: 500; text-align: right; max-width: 55%; }
      .value.bold { font-size: 15px; font-weight: 700; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <div class="receipt">
      <div class="org-header">${logo}${name}${branch}${optional}</div>
      <div class="rows">${body}</div>
    </div>
  </body>
</html>`);
}
