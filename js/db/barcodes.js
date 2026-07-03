// ============================================================
// barcodes.js — توليد وتفعيل باركود الطلاب
// ============================================================
import { sb } from '../supabase-client.js';
import { randomToken } from '../lib/helpers.js';

// يولّد توكيناً جديداً ويفعّله لطالب
export async function generateBarcode(studentId) {
  const token = randomToken(12);
  const { error } = await sb.from('profiles').update({
    barcode_token: token,
    barcode_active: true,
    barcode_updated_at: new Date().toISOString(),
  }).eq('id', studentId);
  if (error) throw error;
  return token;
}

export async function toggleBarcode(studentId, active) {
  const { error } = await sb.from('profiles').update({ barcode_active: active }).eq('id', studentId);
  if (error) throw error;
}
