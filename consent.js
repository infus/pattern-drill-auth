// Direct Supabase Auth REST calls; no third-party script or persistent session.
const auth = 'https://mkqshzbjexwikduewvgw.supabase.co/auth/v1';
const apiKey = 'sb_publishable_JDk5OQDFBldXPtCncDjafg_KrtXLguW';
const el = id => document.getElementById(id);
const status = text => { el('status').textContent = text; };
const params = new URL(location.href).searchParams;
const validId = id => typeof id === 'string' && /^[\w-]{1,128}$/.test(id);
let id = params.get('authorization_id');
let token;

async function api(path, body) {
  const headers = { apikey: apiKey, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(auth + path, { method: body ? 'POST' : 'GET', headers,
    body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', redirect: 'error' });
  if (!res.ok) throw new Error('Auth request failed');
  return res.json();
}
const endpoint = () => `/oauth/authorizations/${id}`;
function redirect(url) {
  const dst = new URL(url);
  if (!(dst.protocol === 'https:' || (dst.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(dst.hostname)))) throw new Error('Unsupported redirect');
  token = undefined;
  location.replace(dst.href);
}
function fail() {
  token = undefined;
  el('review').hidden = el('login').hidden = true;
  status('Cannot complete this request. Restart from your connector in Claude.');
}
let email;
el('login').onsubmit = async event => {
  event.preventDefault();
  email = el('email').value.trim();
  el('login').hidden = true;
  try {
    await api('/otp', { email, create_user: true });
    status('Check your email for the sign-in code and type it here. It works on any device.');
    el('verify').hidden = false;
    el('code').focus();
  } catch { fail(); }
};
el('verify').onsubmit = async event => {
  event.preventDefault();
  el('verify').hidden = true;
  try {
    token = (await api('/verify', { type: 'email', email, token: el('code').value.replace(/\s/g, '') })).access_token;
    if (!token) throw new Error('No session');
    await review();
  } catch {
    status('That code did not work. Check the newest email and try again.');
    el('code').value = '';
    el('verify').hidden = false;
  }
};
async function review() {
  const detail = await api(endpoint());
  if (detail.redirect_url) return redirect(detail.redirect_url);
  el('client').textContent = detail.client.name;
  el('account').textContent = detail.user.email;
  el('scope').textContent = detail.scope;
  el('destination').textContent = detail.redirect_uri;
  status('Choose whether to grant this client access.');
  el('review').hidden = false;
  for (const action of ['approve', 'deny']) el(action).onclick = async () => {
    el('review').hidden = true;
    try { redirect((await api(endpoint() + '/consent', { action })).redirect_url); }
    catch { fail(); }
  };
}
function start() {
  if (window.top !== window.self) return fail();
  if (!validId(id)) return fail();
  status('Sign in to review the connector request.');
  el('login').hidden = false;
}
start();
