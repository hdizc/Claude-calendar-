/*
 * Diari Aku — sambungan terus ke Google Calendar (tanpa server).
 * Guna Google Identity Services (token client) + Calendar REST API v3.
 */
(function (root) {
  'use strict';
  const SCOPE = 'https://www.googleapis.com/auth/calendar.events';
  const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const KEY = 'diari-token';

  let client = null, token = null, exp = 0, pending = null, inflight = null;

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.exp > Date.now()) { token = saved.t; exp = saved.exp; }
  } catch (e) { /* tiada storan */ }

  function waitForGoogle(ms) {
    return new Promise((resolve, reject) => {
      const t0 = Date.now();
      (function poll() {
        if (root.google && root.google.accounts && root.google.accounts.oauth2) return resolve();
        if (Date.now() - t0 > ms) return reject(new Error('Skrip login Google tak dapat dimuatkan. Semak internet.'));
        setTimeout(poll, 100);
      })();
    });
  }

  async function init(clientId) {
    await waitForGoogle(15000);
    client = root.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (r) => {
        const p = pending; pending = null;
        if (!p) return;
        if (r.error) return p.reject(Object.assign(new Error(r.error_description || r.error), { code: 'auth' }));
        token = r.access_token;
        exp = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
        try { localStorage.setItem(KEY, JSON.stringify({ t: token, exp })); } catch (e) { /* abaikan */ }
        p.resolve();
      },
      error_callback: (err) => {
        const p = pending; pending = null;
        const type = err && err.type;
        const text = type === 'popup_closed' ? 'Tetingkap login ditutup.'
          : type === 'popup_failed_to_open' ? 'Popup login disekat. Benarkan popup untuk laman ni.'
          : 'Login tak berjaya.';
        if (p) p.reject(Object.assign(new Error(text), { code: 'auth' }));
      },
    });
  }

  // Mesti dipanggil terus dari klik (popup). silent = tak tanya semula kebenaran.
  function signIn(silent) {
    if (!client) return Promise.reject(Object.assign(new Error('App belum sedia, cuba sekejap lagi.'), { code: 'setup' }));
    if (inflight) return inflight;
    inflight = new Promise((resolve, reject) => {
      pending = { resolve, reject };
      client.requestAccessToken({ prompt: silent ? '' : 'consent' });
    }).finally(() => { inflight = null; });
    return inflight;
  }

  // margin (ms): anggap dah tamat jika baki masa kurang dari ini
  function signedIn(margin) { return !!token && Date.now() < exp - (margin || 0); }

  function clear() {
    token = null; exp = 0;
    try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
  }

  function signOut() {
    if (token && root.google && root.google.accounts) {
      try { root.google.accounts.oauth2.revoke(token, () => {}); } catch (e) { /* abaikan */ }
    }
    clear();
  }

  async function req(method, path, body, query) {
    if (!signedIn()) throw Object.assign(new Error('Sila log masuk semula.'), { code: 'auth' });
    const url = API + (path || '') + (query ? '?' + new URLSearchParams(query) : '');
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: Object.assign({ Authorization: 'Bearer ' + token }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw Object.assign(new Error('Tiada sambungan internet.'), { code: 'offline' });
    }
    if (res.status === 401) { clear(); throw Object.assign(new Error('Sesi login dah tamat. Log masuk semula.'), { code: 'auth' }); }
    if (!res.ok) {
      let msg = 'Google Calendar menolak permintaan (' + res.status + ').';
      try { const j = await res.json(); if (j.error && j.error.message) msg += ' ' + j.error.message; } catch (e) { /* abaikan */ }
      throw Object.assign(new Error(msg), { code: 'http', status: res.status });
    }
    return res.status === 204 ? null : res.json();
  }

  async function list(timeMin, timeMax) {
    const out = [];
    let pageToken = '';
    do {
      const q = { timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' };
      if (pageToken) q.pageToken = pageToken;
      const r = await req('GET', '', null, q);
      out.push(...(r.items || []));
      pageToken = r.nextPageToken || '';
    } while (pageToken && out.length < 1000);
    return out;
  }

  root.GCal = {
    init, signIn, signOut, signedIn, list,
    create: (ev) => req('POST', '', ev),
    patch: (id, body) => req('PATCH', '/' + encodeURIComponent(id), body),
    remove: (id) => req('DELETE', '/' + encodeURIComponent(id)),
  };
})(self);
