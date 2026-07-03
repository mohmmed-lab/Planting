// ============================================================
// tasks.js — بنك المهام
// ============================================================
import { sb } from '../supabase-client.js';

export async function listTasks() {
  const { data, error } = await sb.from('tasks').select('*').order('sort_order');
  if (error) throw error;
  return data;
}

export async function coreTasks() {
  const { data, error } = await sb.from('tasks').select('*').eq('type', 'core').order('sort_order');
  if (error) throw error;
  return data;
}

export async function extraTasks() {
  const { data, error } = await sb.from('tasks').select('*').eq('type', 'extra').order('sort_order');
  if (error) throw error;
  return data;
}

export async function createTask(task) {
  const { error } = await sb.from('tasks').insert(task);
  if (error) throw error;
}

export async function updateTask(id, patch) {
  const { error } = await sb.from('tasks').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteTask(id) {
  const { error } = await sb.from('tasks').delete().eq('id', id);
  if (error) throw error;
}
