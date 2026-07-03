// ============================================================
// grading.js — إرسال التقييم اليومي عبر RPC submit_grading
// ============================================================
import { sb } from '../supabase-client.js';

/**
 * يعتمد تقييم مجموعة طلاب دفعة واحدة.
 * @param {string} date YYYY-MM-DD
 * @param {Array<{student_id:string, tasks:Object, award?:Object}>} gradings
 */
export async function submitGrading(date, gradings) {
  const { data, error } = await sb.rpc('submit_grading', { p_date: date, p_gradings: gradings });
  if (error) throw error;
  return data;
}

// سجلات يوم معيّن لطلاب حلقة (لإعادة تعبئة الشبكة)
export async function logsForDate(date, studentIds) {
  const { data, error } = await sb
    .from('task_logs')
    .select('student_id, task_id, status')
    .eq('date', date)
    .in('student_id', studentIds);
  if (error) throw error;
  return data;
}
