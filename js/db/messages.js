// ============================================================
// messages.js — الرسائل الداخلية مع Supabase Realtime
// ============================================================
import { sb } from '../supabase-client.js';

// محادثة بين طرفين
export async function thread(userA, userB) {
  const { data, error } = await sb
    .from('messages')
    .select('*')
    .or(`and(sender_id.eq.${userA},receiver_id.eq.${userB}),and(sender_id.eq.${userB},receiver_id.eq.${userA})`)
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function sendMessage(senderId, receiverId, body) {
  const { error } = await sb.from('messages').insert({ sender_id: senderId, receiver_id: receiverId, body });
  if (error) throw error;
}

export async function markRead(ids) {
  if (!ids.length) return;
  await sb.from('messages').update({ is_read: true }).in('id', ids);
}

// الاشتراك في الرسائل الواردة الجديدة
export function subscribeInbox(userId, onNew) {
  const channel = sb
    .channel('inbox-' + userId)
    .on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${userId}` },
      (payload) => onNew(payload.new))
    .subscribe();
  return () => sb.removeChannel(channel);
}
