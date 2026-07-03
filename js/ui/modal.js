// ============================================================
// modal.js — النوافذ المنبثقة
// ============================================================
import { el, $ } from '../lib/helpers.js';

/**
 * يفتح نافذة منبثقة. المحتوى إما نص HTML أو عقدة DOM.
 * @returns {{close: Function, root: HTMLElement}}
 */
export function openModal({ title = '', content = '', actions = [] } = {}) {
  const overlay = el('div', { class: 'modal-overlay' });
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: 'var(--z-modal)', display: 'grid',
    placeItems: 'center', padding: '16px', background: 'rgba(0,0,0,0.55)',
    backdropFilter: 'blur(4px)', animation: 'fadeIn .25s var(--ease)',
  });

  const box = el('div', { class: 'glass card-lg modal-box anim-in' });
  Object.assign(box.style, { width: 'min(560px, 100%)', maxHeight: '86vh', overflowY: 'auto' });

  const header = el('div', { class: 'spread', style: 'margin-bottom:var(--space-4)' }, [
    el('h3', { text: title }),
    el('button', { class: 'btn btn-ghost btn-icon', 'aria-label': 'إغلاق', onClick: close }, '✕'),
  ]);

  const body = el('div', { class: 'modal-body' });
  if (typeof content === 'string') body.innerHTML = content;
  else body.appendChild(content);

  box.append(header, body);

  if (actions.length) {
    const foot = el('div', { class: 'row', style: 'justify-content:flex-end;margin-top:var(--space-5)' });
    actions.forEach((a) => {
      const b = el('button', { class: `btn ${a.class || ''}`, text: a.label });
      b.addEventListener('click', () => a.onClick?.({ close }));
      foot.appendChild(b);
    });
    box.appendChild(foot);
  }

  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);

  function onKey(e) { if (e.key === 'Escape') close(); }
  function close() { document.removeEventListener('keydown', onKey); overlay.remove(); }

  return { close, root: box };
}

// نافذة تأكيد جاهزة
export function confirmModal(message, { confirmLabel = 'تأكيد', danger = false } = {}) {
  return new Promise((resolve) => {
    openModal({
      title: 'تأكيد',
      content: `<p>${message}</p>`,
      actions: [
        { label: 'إلغاء', class: 'btn-ghost', onClick: ({ close }) => { close(); resolve(false); } },
        { label: confirmLabel, class: danger ? 'btn-danger' : '', onClick: ({ close }) => { close(); resolve(true); } },
      ],
    });
  });
}
