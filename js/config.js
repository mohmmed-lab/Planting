// ============================================================
// config.js — رابط مشروع Supabase والمفتاح العام
// المفتاح العام (anon/publishable) آمن للعرض في المتصفح لأن
// الحماية الفعلية تتم عبر RLS. لا تضع أبداً مفتاح service_role هنا.
// ============================================================

export const SUPABASE_URL = 'https://duccrvjziwjhhebrbasz.supabase.co/rest/v1/';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR1Y2Nydmp6aXdqaGhlYnJiYXN6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwMjQ2MTYsImV4cCI6MjA5ODYwMDYxNn0.AI-PZo5_-zpGzQPrteic1OhkVrgdeXxPnJItFcBhcNo';

// إعدادات عامة للواجهة
export const APP = {
  name: 'برنامج التحفيز',
  version: '1.0.0',
};
