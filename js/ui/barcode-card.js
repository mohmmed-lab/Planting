// ============================================================
// barcode-card.js — بطاقة هوية الطالب القابلة للطباعة مع QR
// يعتمد مكتبة qrcode (CDN): https://cdn.jsdelivr.net/npm/qrcode/build/qrcode.min.js
// ============================================================
import { el } from '../lib/helpers.js';

/**
 * يبني بطاقة طالب مع رمز QR لتوكين الدخول.
 * @param {{name:string, circle?:string, token:string, center?:string}} data
 * @returns {Promise<HTMLElement>}
 */
export async function buildBarcodeCard({ name, circle = '', token, center = 'برنامج التحفيز' }) {
  const card = el('div', { class: 'glass card-lg' , style:
    'width:320px;text-align:center;background:var(--grad-emerald);color:#fff;' });
  const qrCanvas = el('canvas', { style: 'background:#fff;border-radius:12px;padding:8px' });

  if (window.QRCode) {
    try { await window.QRCode.toCanvas(qrCanvas, token, { width: 200, margin: 1 }); }
    catch (e) { console.error(e); }
  }

  card.append(
    el('div', { style: 'font-weight:900;font-size:1.1rem;margin-bottom:6px', text: center }),
    el('div', { style: 'font-size:.85rem;opacity:.85;margin-bottom:14px', text: circle }),
    qrCanvas,
    el('div', { style: 'font-weight:900;font-size:1.3rem;margin-top:14px', text: name }),
    el('div', { style: 'font-family:monospace;letter-spacing:2px;margin-top:6px;opacity:.8', text: token }),
  );
  return card;
}

// يطبع عقدة واحدة أو أكثر
export function printCards(nodes) {
  const w = window.open('', '_blank');
  w.document.write('<html dir="rtl"><head><title>بطاقات الطلاب</title>');
  w.document.write('<style>body{font-family:Tajawal,sans-serif;display:flex;flex-wrap:wrap;gap:16px;padding:20px;justify-content:center}@media print{@page{margin:10mm}}</style>');
  w.document.write('</head><body></body></html>');
  (Array.isArray(nodes) ? nodes : [nodes]).forEach((n) => w.document.body.appendChild(n.cloneNode(true)));
  w.document.close();
  setTimeout(() => { w.focus(); w.print(); }, 400);
}
