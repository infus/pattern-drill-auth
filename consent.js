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
  el('review').hidden = el('login').hidden = el('pw').hidden = true;
  status('Cannot complete this request. Restart from your connector in Claude.');
}
const back = () => 'https://infus.github.io/pattern-drill-auth/?authorization_id=' + encodeURIComponent(id);
el('apple').onclick = () => {
  el('login').hidden = el('pw').hidden = true;
  status('Opening Apple sign-in…');
  location.assign(`${auth}/authorize?provider=apple&redirect_to=${encodeURIComponent(back())}`);
};
el('login').onsubmit = async event => {
  event.preventDefault();
  el('login').hidden = el('pw').hidden = true;
  try {
    await api('/otp?redirect_to=' + encodeURIComponent(back()), { email: el('email').value.trim(), create_user: true });
    status('Check your email and tap the sign-in link. It works on any device or browser within an hour.');
  } catch { fail(); }
};
el('pwlogin').onsubmit = async event => {
  event.preventDefault();
  el('login').hidden = el('pw').hidden = true;
  status('Signing in…');
  try {
    const res = await api('/token?grant_type=password', { email: el('pwemail').value.trim(), password: el('password').value });
    el('password').value = '';
    token = res.access_token;
    await review();
  } catch {
    token = undefined;
    el('password').value = '';
    status('Wrong email or password.');
    el('login').hidden = el('pw').hidden = false;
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
  const hash = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname + location.search);
  if (hash.get('access_token')) {
    token = hash.get('access_token');
    return review().catch(fail);
  }
  if (hash.get('error')) status(/signup|not allowed/i.test(hash.get('error_description') || '') ? 'This Apple ID is not allowed to sign in yet.' : 'That sign-in link expired or was already used. Try again.');
  else status('Sign in to review the connector request.');
  el('login').hidden = el('pw').hidden = false;
}
start();
