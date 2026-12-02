// Direct Supabase Auth REST calls; no third-party script or persistent session.
const auth = 'https://mkqshzbjexwikduewvgw.supabase.co/auth/v1';
const apiKey = 'sb_publishable_JDk5OQDFBldXPtCncDjafg_KrtXLguW';
const page = 'https://infus.github.io/pattern-drill-auth/';
const pending = 'pattern-drill:pending-link';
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
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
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
  status('Cannot complete this request. Restart from your connector and open the newest email in this browser.');
}
el('login').onsubmit = async event => {
  event.preventDefault();
  el('login').hidden = true;
  try {
    const verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    localStorage.setItem(pending, JSON.stringify({ id, verifier, expires: Date.now() + 15*60_000 }));
    await api('/otp?redirect_to=' + encodeURIComponent(page), { email: el('email').value.trim(), code_challenge: challenge, code_challenge_method: 's256' });
    status('Check your email. Open the sign-in link in this browser within 15 minutes.');
  } catch { fail(); }
};
async function start() {
  if (window.top !== window.self) return fail();
  if (!params.has('code')) {
    if (!validId(id)) return fail();
    status('Sign in to review the connector request.');
    el('login').hidden = false;
    return;
  }
  history.replaceState(null, '', location.pathname);
  const request = JSON.parse(localStorage.getItem(pending));
  localStorage.removeItem(pending);
  if (!request || !validId(request.id) || request.expires < Date.now()) return fail();
  id = request.id;
  token = (await api('/token?grant_type=pkce', { auth_code: params.get('code'), code_verifier: request.verifier })).access_token;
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
start().catch(fail);
