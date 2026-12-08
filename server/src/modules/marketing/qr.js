/**
 * QR kod: PNG (`qrcode` paketi) va chop etish uchun A4 PDF (vektor kvadratlar — har qanday
 * o'lchamda tiniq). PDF qo'lda yasaladi: bitta sahifa, Helvetica shrift, QR markazda.
 */
import QRCode from 'qrcode';

const QR_OPTIONS = { errorCorrectionLevel: 'M', margin: 2 };

export async function qrPng(text, size = 512) {
  const width = Math.min(2048, Math.max(64, Number(size) || 512));
  return QRCode.toBuffer(text, { ...QR_OPTIONS, type: 'png', width });
}

/** PDF matni WinAnsi'da: lotin harflari diakritikasiz qoladi, qolganlari tushib qoladi */
function pdfText(value) {
  const ascii = String(value ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʻʼ`]/g, "'")
    .replace(/[^\x20-\x7e]/g, '');
  return ascii.replace(/([\\()])/g, '\\$1');
}

/** Helvetica kengligi taxminan 0.5em — matnni markazlash uchun */
const textX = (text, fontSize) => Math.max(40, (595 - text.length * fontSize * 0.5) / 2);

export function qrPdf(text, { title = '', caption = '' } = {}) {
  const qr = QRCode.create(text, { errorCorrectionLevel: QR_OPTIONS.errorCorrectionLevel });
  const { size } = qr.modules;
  const box = 400;
  const cell = box / size;
  const left = (595 - box) / 2;
  const top = 842 - 190;

  const parts = ['0 0 0 rg'];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!qr.modules.get(row, col)) continue;
      const x = (left + col * cell).toFixed(3);
      const y = (top - (row + 1) * cell).toFixed(3);
      parts.push(`${x} ${y} ${cell.toFixed(3)} ${cell.toFixed(3)} re`);
    }
  }
  parts.push('f');

  const heading = pdfText(title).slice(0, 60);
  if (heading) {
    parts.push(`BT /F1 26 Tf ${textX(heading, 26).toFixed(1)} 720 Td (${heading}) Tj ET`);
  }
  const url = pdfText(caption || text).slice(0, 90);
  parts.push(`BT /F1 16 Tf ${textX(url, 16).toFixed(1)} ${top - box - 40} Td (${url}) Tj ET`);
  const content = parts.join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}
