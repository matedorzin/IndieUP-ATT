import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL  = "https://hggdewlbxwipsivbksmv.supabase.co";
const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhnZ2Rld2xieHdpcHNpdmJrc212Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0NDYzOTAsImV4cCI6MjA3ODAyMjM5MH0.1JQMXOc8_aYUZoK62JqRGCMwgx8jZW8sQuiHpYvKn6I";

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON);

export function setupAuthHeader(){
  const loginLink = document.getElementById('loginLink');
  const logoutBtn = document.getElementById('logoutBtn');
  sb.auth.getSession().then(({ data })=>{
    const has = !!data.session;
    if (loginLink) loginLink.classList.toggle('hidden', has);
    if (logoutBtn) logoutBtn.classList.toggle('hidden', !has);
  });
  document.getElementById('logoutBtn')?.addEventListener('click', async ()=>{
    await sb.auth.signOut();
    location.href = 'login.html';
  });
}

export async function signIn(emailOrUser, password, { remember=false }={}){
  let email = emailOrUser.trim();
  if (!email.includes('@')) {
    const { data: prof } = await sb.from('profiles').select('email').eq('username', email).maybeSingle();
    if (prof?.email) email = prof.email;
  }
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  const msg = (error?.message || '').toLowerCase();
  const emailNotConfirmed = !!error && (msg.includes('email not confirmed') || msg.includes('confirm your email'));
  return { data, error, emailNotConfirmed };
}

export async function signInWithProvider(provider){
  const { data, error } = await sb.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}/index.html`,
      queryParams: { prompt: 'consent' }
    }
  });
  if (error) alert(error.message);
  return data;
}

export async function resendVerification(email){
  const { error } = await sb.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: `${window.location.origin}/login.html` }
  });
  return { error };
}

export async function signUp({ email, password, username, is_creator=false }){
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${window.location.origin}/login.html`,
      data: { username, is_creator }
    }
  });
  if (error) return { error };
  const needsEmailConfirm = !data.session;
  return { needsEmailConfirm };
}

export async function checkUsername(u){
  const { data, error } = await sb.from('profiles').select('id').eq('username', u).maybeSingle();
  if (error) return true; 
  return !data;           
}
