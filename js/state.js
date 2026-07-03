// ============================================================
// state.js — مخزن حالة بسيط (كائن مركزي + مستمعون)
// بديل خفيف عن مكتبات إدارة الحالة، بلا أي بيانات وهمية.
// ============================================================

const _state = {};
const _listeners = new Map(); // key -> Set<fn>

export function setState(key, value) {
  _state[key] = value;
  (_listeners.get(key) || []).forEach((fn) => {
    try { fn(value); } catch (e) { console.error(e); }
  });
}

export function getState(key) { return _state[key]; }

export function subscribe(key, fn) {
  if (!_listeners.has(key)) _listeners.set(key, new Set());
  _listeners.get(key).add(fn);
  return () => _listeners.get(key)?.delete(fn); // دالة إلغاء الاشتراك
}
