/* Diari Aku — logik app */
(function () {
  'use strict';
  const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kuala_Lumpur';
  const PR = {
    1: { n: 'Tinggi', c: '11', k: 'p1', v: 'var(--hi)' },
    2: { n: 'Sederhana', c: '5', k: 'p2', v: 'var(--md)' },
    3: { n: 'Rendah', c: '2', k: 'p3', v: 'var(--lo)' },
  };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const parseYmd = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
  const fT = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const fD = (d) => d.toLocaleDateString('ms-MY', { weekday: 'long', day: 'numeric', month: 'long' });
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* abaikan */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } },
  };

  let events = [], view = 0, byPri = true, drafts = [], delAsk = null, lastSync = store.get('diari-synced', 0);

  /* ---------- paparan umum ---------- */
  function show(state) {
    $('setup').hidden = state !== 'setup';
    $('login').hidden = state !== 'login';
    $('mainGrid').hidden = state !== 'main';
    $('form').hidden = state !== 'main';
  }
  function msg(text, err, btn) {
    const box = $('msgs'); box.innerHTML = ''; if (!text) return;
    const p = document.createElement('div'); p.className = 'msg' + (err ? ' err' : '');
    const s = document.createElement('span'); s.textContent = text; p.append(s);
    if (btn) { const b = document.createElement('button'); b.textContent = btn.label; b.onclick = btn.fn; p.append(b); }
    box.append(p);
  }
  const hasData = () => events.length > 0 || !!lastSync;
  function setReconnect(on) { $('reconnect').hidden = !on; }
  function handle(e, retry) {
    if (e && e.code === 'auth') {
      // Login tamat: kekalkan jadual terakhir, tunjuk jalur "Sambung semula"
      if (hasData()) { show('main'); render(); setReconnect(true); if (e.message && !/tamat|semula/i.test(e.message)) msg(e.message, true); }
      else { show('login'); $('stats').innerHTML = ''; }
      return;
    }
    msg(e && e.message ? e.message : 'Ada masalah.', true, retry ? { label: 'Cuba lagi', fn: retry } : null);
  }
  // Pastikan login masih sah sebelum tindakan. MESTI dipanggil sebelum sebarang await dalam klik,
  // supaya browser benarkan popup Google. Kalau token masih sah, tiada popup langsung.
  function ensure() {
    if (GCal.signedIn(5 * 60 * 1000)) return Promise.resolve();
    const wasStale = !$('reconnect').hidden;
    return GCal.signIn(true).then(() => {
      store.set('diari-logged-before', true);
      setReconnect(false);
      if (wasStale) setTimeout(load, 0);
    });
  }

  /* ---------- baca event ---------- */
  function toEv(e) {
    const st = e.start || {}, en = e.end || {};
    let s, t, all = false;
    if (st.dateTime) s = new Date(st.dateTime); else if (st.date) { all = true; s = parseYmd(st.date); }
    if (en.dateTime) t = new Date(en.dateTime); else if (en.date) t = parseYmd(en.date);
    if (!s || isNaN(s)) return null;
    if (!t || isNaN(t)) t = all ? addD(s, 1) : new Date(+s + 36e5);
    const priv = (e.extendedProperties && e.extendedProperties.private) || {};
    let p = Number(priv.diariPriority) || 0;
    if (!p) {
      const m = String(e.description || '').match(/Prioriti:\s*(Tinggi|Sederhana|Rendah)/i);
      if (m) p = { tinggi: 1, sederhana: 2, rendah: 3 }[m[1].toLowerCase()];
      else if (e.colorId === '11' || e.colorId === '4') p = 1;
      else if (e.colorId === '2' || e.colorId === '10') p = 3;
      else p = 2;
    }
    return { id: e.id, title: e.summary || '(tiada tajuk)', s, t, all, p, done: priv.diariDone === '1', loc: e.location || '', type: e.eventType };
  }
  async function load() {
    const now = day0(new Date());
    $('fresh').textContent = 'Memuatkan…';
    try {
      const raw = await GCal.list(now, addD(now, 8));
      events = raw.filter((e) => e.status !== 'cancelled' && e.eventType !== 'workingLocation').map(toEv).filter(Boolean);
      lastSync = Date.now();
      store.set('diari-cache', raw); store.set('diari-synced', lastSync);
      msg(''); setReconnect(false); show('main'); render();
    } catch (e) {
      if (e.code === 'offline') { render(); msg('Tiada internet. Ini data terakhir yang disimpan.', true, { label: 'Cuba lagi', fn: load }); }
      else handle(e, load);
    }
  }
  const onDay = (e, d) => { const a = day0(d), b = addD(a, 1); return e.s < b && e.t > a; };

  /* ---------- lukis ---------- */
  function render() {
    const now = new Date(), d = addD(day0(now), view);
    const items = events.filter((e) => onDay(e, d));
    items.sort((a, b) => (a.done - b.done) || (byPri ? a.p - b.p : 0) || (b.all - a.all) || (a.s - b.s));
    const todays = events.filter((e) => onDay(e, now));
    const hi = todays.filter((e) => e.p === 1 && !e.done).length;
    const next = todays.filter((e) => !e.all && e.s > now && !e.done).sort((a, b) => a.s - b.s)[0];
    $('stats').innerHTML = `<span><b>${todays.length}</b> perkara hari ini</span><span><b>${hi}</b> penting belum siap</span>` +
      (next ? `<span>Seterusnya: <b>${esc(fT(next.s))}</b> ${esc(next.title)}</span>` : '');

    // Fokus: perkara paling penting yang belum siap hari ini
    const focus = todays.filter((e) => !e.done && (e.all || e.t > now)).sort((a, b) => a.p - b.p || a.s - b.s)[0];
    $('focus').hidden = view !== 0 || !focus;
    if (focus) {
      $('focus').style.borderLeftColor = PR[focus.p].v;
      $('focus').innerHTML = `<span class="hint">Fokus dulu</span><b>${esc(focus.title)}</b><span class="hint">${focus.all ? 'Sepanjang hari' : esc(fT(focus.s)) + ' – ' + esc(fT(focus.t))} · Prioriti ${PR[focus.p].n}</span>`;
    }

    $('listTitle').textContent = view ? 'Prioriti esok' : 'Prioriti hari ini';
    $('list').innerHTML = items.length ? items.map((e) => {
      const P = PR[e.p];
      return `<li class="it${e.done ? ' done' : ''}" data-id="${esc(e.id)}">
        <input type="checkbox" aria-label="Tanda siap: ${esc(e.title)}" ${e.done ? 'checked' : ''}>
        <div class="tm">${e.all ? 'Sehari' : esc(fT(e.s))}${e.all ? '' : `<small>hingga ${esc(fT(e.t))}</small>`}</div>
        <div class="bd"><div class="nm">${esc(e.title)}</div><div class="sub"><button class="pill ${P.k}" data-a="pri" aria-label="Prioriti ${P.n}, ketik untuk tukar">${P.n}</button>${e.loc ? `<span>${esc(e.loc)}</span>` : ''}</div></div>
        <div class="act">${delAsk === e.id ? '<button class="del" data-a="yes">Padam?</button> <button class="del ghost" data-a="no">Tak</button>' : '<button class="del ghost" data-a="ask" aria-label="Padam event">Padam</button>'}</div>
      </li>`;
    }).join('') : `<li class="empty">${view ? 'Esok' : 'Hari ini'} kosong. Tulis sesuatu di atas untuk tambah.</li>`;

    const days = [];
    for (let i = 1; i < 8; i++) {
      const dd = addD(day0(now), i);
      const ev = events.filter((e) => onDay(e, dd)).sort((a, b) => (b.all - a.all) || (a.s - b.s));
      if (ev.length) days.push([dd, ev]);
    }
    $('week').innerHTML = days.length ? days.map(([dd, ev]) => `<div class="day">${esc(fD(dd))}</div>` + ev.map((e) =>
      `<div class="mini"><span>${e.all ? 'Sehari' : esc(fT(e.s))}</span><span><i class="dot" style="background:${PR[e.p].v}"></i>${esc(e.title)}</span></div>`).join('')).join('')
      : '<p class="empty">Tiada apa-apa lagi minggu ni.</p>';
    $('fresh').textContent = lastSync ? 'Dikemas kini ' + fT(new Date(lastSync)) : '';
  }

  /* ---------- tindakan pada senarai ---------- */
  $('list').addEventListener('change', async (ev) => {
    const li = ev.target.closest('.it'); if (!li) return;
    const e = events.find((x) => x.id === li.dataset.id); if (!e) return;
    const val = ev.target.checked;
    const ready = ensure();
    e.done = val; render();
    try { await ready; await GCal.patch(e.id, { extendedProperties: { private: { diariDone: val ? '1' : '0' } } }); }
    catch (err) { e.done = !val; render(); handle(err); }
  });
  $('list').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const id = b.closest('.it').dataset.id;
    const e = events.find((x) => x.id === id);
    const a = b.dataset.a;
    if (a === 'ask') { delAsk = id; render(); return; }
    if (a === 'no') { delAsk = null; render(); return; }
    if (a === 'pri' && e) {
      const ready = ensure();
      const old = e.p; e.p = old === 3 ? 1 : old + 1; render();
      try { await ready; await GCal.patch(id, { colorId: PR[e.p].c, extendedProperties: { private: { diariPriority: String(e.p) } } }); }
      catch (err) { e.p = old; render(); handle(err); }
      return;
    }
    if (a === 'yes') {
      const ready = ensure();
      b.disabled = true; b.textContent = 'Memadam…';
      try { await ready; await GCal.remove(id); events = events.filter((x) => x.id !== id); delAsk = null; render(); msg('Event dipadam.'); }
      catch (err) { delAsk = null; render(); handle(err, load); }
    }
  });
  document.querySelectorAll('.tabs [data-v]').forEach((b) => { b.onclick = () => {
    view = +b.dataset.v;
    document.querySelectorAll('.tabs [data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  }; });
  $('sortBtn').onclick = () => { byPri = !byPri; $('sortBtn').textContent = 'Susun: ' + (byPri ? 'prioriti' : 'masa'); render(); };

  /* ---------- tulis → draf ---------- */
  $('txt').value = store.get('diari-draft', '');
  $('txt').addEventListener('input', () => store.set('diari-draft', $('txt').value));
  function showDrafts() {
    $('previewBox').hidden = !drafts.length;
    $('prev').innerHTML = drafts.map((d, i) => `<div class="pv" data-i="${i}">
      <input class="t" data-k="title" value="${esc(d.title)}" aria-label="Tajuk">
      <div class="f">
        <label>Tarikh<input type="date" data-k="date" value="${esc(d.date)}"></label>
        <label>Mula<input type="time" data-k="start" value="${esc(d.start)}" ${d.allDay ? 'disabled' : ''}></label>
        <label>Tamat<input type="time" data-k="end" value="${esc(d.end)}" ${d.allDay ? 'disabled' : ''}></label>
        <label>Prioriti<select data-k="priority">${[1, 2, 3].map((n) => `<option value="${n}" ${d.priority === n ? 'selected' : ''}>${PR[n].n}</option>`).join('')}</select></label>
      </div>
      <div class="row"><label class="chk"><input type="checkbox" data-k="allDay" ${d.allDay ? 'checked' : ''}> Sepanjang hari</label>
        <input class="loc" data-k="location" value="${esc(d.location)}" placeholder="Lokasi (pilihan)" aria-label="Lokasi">
        <button class="ghost del" data-rm="${i}">Buang</button></div>
    </div>`).join('');
  }
  $('prev').addEventListener('input', (ev) => {
    const k = ev.target.dataset.k, box = ev.target.closest('.pv'); if (!k || !box) return;
    const d = drafts[+box.dataset.i];
    if (k === 'allDay') { d.allDay = ev.target.checked; if (!d.allDay && !d.start) { d.start = '09:00'; d.end = '10:00'; } showDrafts(); return; }
    d[k] = k === 'priority' ? +ev.target.value : ev.target.value;
  });
  $('prev').addEventListener('click', (ev) => { const b = ev.target.closest('[data-rm]'); if (b) { drafts.splice(+b.dataset.rm, 1); showDrafts(); } });
  $('cancel').onclick = () => { drafts = []; showDrafts(); };
  $('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = $('txt').value.trim(); if (!text) { $('txt').focus(); return; }
    const r = DiariParser.parse(text, new Date());
    if (!r.length) { $('status').textContent = 'Tak jumpa event dalam ayat tu.'; return; }
    drafts = drafts.concat(r); showDrafts();
    $('status').textContent = `${r.length} event dijumpai. Semak di bawah.`;
    $('previewBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  function endOf(d) {
    if (d.end && d.end > d.start) return d.end;
    const [h, m] = d.start.split(':').map(Number); const x = new Date(2000, 0, 1, h, m + 60);
    return x.getDate() > 1 ? '23:59' : `${pad(x.getHours())}:${pad(x.getMinutes())}`;
  }
  function toGoogle(d) {
    const timed = !d.allDay && d.start;
    const body = {
      summary: d.title || '(tiada tajuk)',
      description: `Prioriti: ${PR[d.priority].n}\n— ditambah melalui Diari Aku`,
      colorId: PR[d.priority].c,
      extendedProperties: { private: { diariPriority: String(d.priority), diariDone: '0' } },
      start: timed ? { dateTime: `${d.date}T${d.start}:00`, timeZone: TZ } : { date: d.date },
      end: timed ? { dateTime: `${d.date}T${endOf(d)}:00`, timeZone: TZ } : { date: ymd(addD(parseYmd(d.date), 1)) },
    };
    if (d.location) body.location = d.location;
    // Prioriti tinggi: ingatkan 1 jam dan 10 minit sebelum
    if (timed && d.priority === 1) body.reminders = { useDefault: false, overrides: [{ method: 'popup', minutes: 60 }, { method: 'popup', minutes: 10 }] };
    return body;
  }
  $('save').onclick = async () => {
    const ready = ensure();
    const btn = $('save'); btn.disabled = true; let ok = 0; const left = [];
    try { btn.textContent = 'Menyambung ke Google…'; await ready; }
    catch (e) { btn.disabled = false; btn.textContent = 'Simpan ke Google Calendar'; msg(e.message + ' Draf awak masih ada, tekan Simpan sekali lagi.', true); return; }
    for (const d of drafts) {
      btn.textContent = `Menyimpan ${ok + left.length + 1}/${drafts.length}…`;
      try { await GCal.create(toGoogle(d)); ok++; }
      catch (e) { left.push(d); if (e.code === 'auth') { handle(e); break; } msg(`“${d.title}” tak dapat disimpan. ${e.message}`, true); }
    }
    const rest = drafts.slice(ok + left.length);
    drafts = left.concat(rest); showDrafts();
    btn.disabled = false; btn.textContent = 'Simpan ke Google Calendar';
    if (ok) {
      if (!drafts.length) { msg(`${ok} event disimpan ke Google Calendar.`); $('txt').value = ''; store.del('diari-draft'); }
      $('status').textContent = ''; load();
    }
  };

  /* ---------- suara (Chrome / Android) ---------- */
  (function () {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    const rec = new SR(); rec.lang = 'ms-MY'; rec.interimResults = true; rec.continuous = false;
    const mic = $('mic'); mic.hidden = false; let on = false;
    const set = (v) => { on = v; mic.toggleAttribute('data-on', v); mic.textContent = v ? '■ Berhenti' : '🎙 Cakap'; if (!v) $('partial').hidden = true; };
    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) { const t = $('txt'); t.value = (t.value.trim() + ' ' + r[0].transcript).trim(); t.dispatchEvent(new Event('input')); }
        else interim += r[0].transcript;
      }
      $('partial').hidden = !interim; $('partial').textContent = interim;
    };
    rec.onend = () => set(false);
    rec.onerror = (ev) => { set(false); if (ev.error === 'not-allowed') { mic.hidden = true; $('status').textContent = 'Mikrofon tidak dibenarkan.'; } };
    mic.onclick = () => { if (on) rec.stop(); else { try { rec.start(); set(true); } catch (e) { set(false); } } };
  })();

  /* ---------- tetapan ---------- */
  $('menuBtn').onclick = () => { $('who').textContent = GCal.signedIn() ? 'Disambung ke Google Calendar.' : 'Belum log masuk.'; $('menu').showModal(); };
  $('refreshBtn').onclick = () => { const r = ensure(); $('menu').close(); r.then(load, (e) => handle(e)); };
  $('reconnectBtn').onclick = () => {
    const b = $('reconnectBtn'); const r = ensure(); b.disabled = true; b.textContent = 'Menyambung…';
    r.then(load, (e) => msg(e.message, true)).finally(() => { b.disabled = false; b.textContent = 'Sambung semula'; });
  };
  $('logoutBtn').onclick = () => { GCal.signOut(); store.del('diari-cache'); store.del('diari-synced'); lastSync = 0; events = []; setReconnect(false); $('menu').close(); show('login'); $('stats').innerHTML = ''; };
  $('resetBtn').onclick = () => { store.del('diari-client-id'); GCal.signOut(); $('menu').close(); location.reload(); };

  /* ---------- mula ---------- */
  $('today').textContent = fD(new Date());
  $('origin').textContent = location.origin;
  const cached = store.get('diari-cache', null);
  if (Array.isArray(cached)) events = cached.filter((e) => e.status !== 'cancelled').map(toEv).filter(Boolean);

  async function boot() {
    const clientId = (window.DIARI_CONFIG && window.DIARI_CONFIG.clientId) || store.get('diari-client-id', '');
    if (!clientId) { show('setup'); return; }
    try { await GCal.init(clientId); }
    catch (e) { show('login'); $('login').querySelector('p').textContent = e.message; $('loginBtn').hidden = true; return; }
    if (GCal.signedIn()) { show('main'); render(); load(); }
    else if (hasData()) { show('main'); render(); setReconnect(true); }
    else show('login');
  }
  $('setupForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = $('cid').value.trim();
    if (!/\.apps\.googleusercontent\.com$/.test(v)) { $('cid').setCustomValidity('Client ID biasanya berakhir dengan .apps.googleusercontent.com'); $('cid').reportValidity(); return; }
    store.set('diari-client-id', v); boot();
  });
  $('cid').addEventListener('input', () => $('cid').setCustomValidity(''));
  $('loginBtn').onclick = async () => {
    const b = $('loginBtn'); b.disabled = true;
    try { await GCal.signIn(store.get('diari-logged-before', false)); store.set('diari-logged-before', true); setReconnect(false); show('main'); render(); load(); }
    catch (e) { msg(''); $('login').querySelector('p').textContent = e.message + ' Cuba lagi.'; }
    finally { b.disabled = false; }
  };
  function tick() {
    if (document.hidden || !$('setup').hidden || !$('login').hidden) return;
    if (GCal.signedIn()) load(); else if (hasData()) setReconnect(true);
  }
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 5 * 60 * 1000);
  boot();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
