// ============================================================
// store.js — المتجر وعمليات الشراء
// ============================================================
import { sb } from '../supabase-client.js';

export async function listItems({ activeOnly = true } = {}) {
  let q = sb.from('store_items').select('*');
  if (activeOnly) q = q.eq('is_active', true);
  const { data, error } = await q.order('cost');
  if (error) throw error;
  return data;
}

// شراء عنصر عبر RPC (يخصم العملات فقط ويسجّل الطلب)
export async function purchase(itemId) {
  const { data, error } = await sb.rpc('purchase_item', { p_item: itemId });
  if (error) throw error;
  return data;
}

export async function myPurchases(studentId) {
  const { data, error } = await sb
    .from('purchase_logs')
    .select('*, store_items(title, icon_name)')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// إدارة عناصر المتجر (المشرف)
export async function createItem(item)  { const { error } = await sb.from('store_items').insert(item); if (error) throw error; }
export async function updateItem(id, p) { const { error } = await sb.from('store_items').update(p).eq('id', id); if (error) throw error; }
export async function deleteItem(id)    { const { error } = await sb.from('store_items').delete().eq('id', id); if (error) throw error; }
