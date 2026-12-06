/*
 * Diari Aku — pemahaman ayat (tanpa AI).
 * Tukar ayat Bahasa Melayu / English / rojak kepada senarai event.
 *
 *   DiariParser.parse("Esok 3 petang meeting dengan Ali, penting", new Date())
 *   → [{ title, date:"YYYY-MM-DD", start:"15:00", end:"16:00", allDay:false, priority:1, location:"" }]
 *
 * priority: 1 = Tinggi, 2 = Sederhana, 3 = Rendah
 * Berfungsi dalam browser (window.DiariParser) dan Node (module.exports).
 */
(function (root) {
  'use strict';

  const DAYS = {
    isnin: 1, monday: 1, selasa: 2, tuesday: 2, rabu: 3, wednesday: 3,
    khamis: 4, thursday: 4, jumaat: 5, jumaaat: 5, jumat: 5, friday: 5,
    sabtu: 6, saturday: 6, ahad: 0, sunday: 0,
  };
  const MONTHS = {
    januari: 1, january: 1, jan: 1, februari: 2, february: 2, feb: 2,
    mac: 3, march: 3, mar: 3, april: 4, apr: 4, mei: 5, may: 5,
    jun: 6, june: 6, julai: 7, july: 7, jul: 7, ogos: 8, august: 8, aug: 8, ogo: 8,
    september: 9, sept: 9, sep: 9, oktober: 10, october: 10, okt: 10, oct: 10,
    november: 11, nov: 11, disember: 12, december: 12, dis: 12, dec: 12,
  };
  const DAY_RE = Object.keys(DAYS).sort((a, b) => b.length - a.length).join('|');
  const MON_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');

  // Waktu dalam hari
  const PERIOD = '(am|pm|pagi|pg|tengah\\s*h?ari|tgh\\s*hari|tghari|tghr|petang|ptg|malam|mlm)';
  const NUM = '(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*(setengah|stgh|suku))?';
  const END = '(?![a-z0-9])';
  const RANGE_SEP = '\\s*(?:-|–|—|hingga|sampai|smpai|sehingga|until|till|to|ke)\\s*';

  const RE = {
    numDate: /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/i,
    dayMon: new RegExp(`\\b(\\d{1,2})(?:hb|haribulan|st|nd|rd|th)?\\s*(${MON_RE})\\b(?:\\s+(\\d{4}))?`, 'i'),
    monDay: new RegExp(`\\b(${MON_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s*(\\d{4}))?`, 'i'),
    inDays: /\b(?:dalam\s+(\d{1,2})\s+hari(?:\s+lagi)?|(\d{1,2})\s+hari\s+lagi|in\s+(\d{1,2})\s+days?)\b/i,
    periodNi: /\b(pagi|tengah\s*h?ari|tgh\s*hari|petang|ptg|malam|mlm)\s+(?:ni|ini)\b/i,
    today: /\b(?:hari\s*ni|hari\s*ini|harini|today)\b/i,
    tonight: /\btonight\b/i,
    tomorrow: /\b(?:esok|besok|esk|tomorrow|tmrw|tmr)\b/i,
    lusa: /\blusa\b/i,
    tulat: /\btulat\b/i,
    nextDay: new RegExp(`\\bnext\\s+(${DAY_RE})\\b`, 'i'),
    weekday: new RegExp(`\\b(?:hari\\s+)?(this\\s+)?(${DAY_RE})(?:\\s+(ni|ini))?(?:\\s+(minggu\\s+depan|depan|next\\s+week))?\\b`, 'i'),
    nextWeek: /\b(?:minggu\s+depan|next\s+week)\b/i,
    nextMonth: /\b(?:bulan\s+depan|next\s+month)\b/i,

    range: new RegExp(`(?:\\b(dari|from|pukul|pkl|jam)\\s*)?\\b${NUM}\\s*${PERIOD}?${RANGE_SEP}(?:pukul\\s*|pkl\\s*)?${NUM}\\s*${PERIOD}?${END}`, 'i'),
    withPeriod: new RegExp(`(?:\\b(?:pukul|pkl|jam|at|@)\\s*)?\\b${NUM}\\s*${PERIOD}${END}`, 'i'),
    clock: /(?:\b(?:pukul|pkl|jam|at|@)\s*)?\b(\d{1,2}):(\d{2})\b/i,
    prefixed: new RegExp(`\\b(?:pukul|pkl|jam|at|@)\\s*${NUM}${END}`, 'i'),
    loosePeriod: /\b(pagi|tengah\s*h?ari|tgh\s*hari|tghari|petang|ptg|malam|mlm|tonight)\b/i,

    durHour: /\b(?:selama\s+|for\s+)?(\d+(?:[.,]\d+)?)\s*(?:jam|hours?|hrs?)\b(?:\s*(setengah|stgh))?/i,
    durMin: /\b(?:selama\s+|for\s+)?(\d{1,3})\s*(?:minit|mins?|minutes?)\b/i,
    durWords: /\b(?:selama\s+)?(sejam(?:\s+setengah)?|setengah\s+jam|sehari\s+suntuk)\b/i,

    low: /\b(?:(?:kalau|kalo|klu|kalu|jika|if)\s+(?:sempat|free|lapang|ada\s+masa|rajin|boleh)|(?:tak|tidak|x|tk)\s+penting|tak\s+urgent|optional|maybe|mungkin|santai|low\s+priority)\b/i,
    high: /(?:\b(?:sangat\s+|amat\s+|paling\s+|very\s+|super\s+)?(?:penting|urgent|wajib|asap|segera|kritikal|critical|important|high\s+priority|priority)\b|!{2,})/i,
    highTopic: /\b(?:deadline|due|hantar|submit|exam|peperiksaan|periksa|ujian|test|kuiz|quiz|interview|temuduga|temu\s+duga|doktor|doctor|klinik|clinic|hospital|bayar|bil|flight|penerbangan|mahkamah|court)\b/i,
    lowTopic: /\b(?:lepak|wayang|movie|netflix|main\s+game|gaming|jalan[-\s]jalan|shopping)\b/i,

    location: /(?:^|\s)(?:di|kat|dekat|dkt|at|@)\s+([^,]+?)(?=\s+(?:dengan|dgn|with|untuk|utk|for|bersama|bawa)\b|,|$)/i,
  };

  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };

  function periodKey(p) {
    if (!p) return '';
    p = p.toLowerCase().replace(/\s+/g, '');
    if (/^(am|pagi|pg)$/.test(p)) return 'am';
    if (/^(tengahhari|tengahari|tghhari|tghari|tghr)$/.test(p)) return 'noon';
    if (/^(pm|petang|ptg)$/.test(p)) return 'pm';
    if (/^(malam|mlm|tonight)$/.test(p)) return 'night';
    return '';
  }

  // Tukar jam 12-jam + waktu kepada jam 24-jam
  function to24(h, period) {
    h = Number(h);
    switch (period) {
      case 'am': return h === 12 ? 0 : h;
      case 'noon': return h <= 6 ? h + 12 : h;
      case 'pm': return h < 12 ? h + 12 : h;
      case 'night': return h === 12 ? 0 : (h >= 5 && h < 12 ? h + 12 : h);
      default:
        if (h >= 13) return h;
        if (h === 12) return 12;
        return h <= 6 ? h + 12 : h; // "pukul 3" → 3 petang, "pukul 9" → 9 pagi
    }
  }
  function minutesOf(m, frac) {
    if (m) return Number(m);
    if (!frac) return 0;
    return /suku/i.test(frac) ? 15 : 30;
  }
  const fmt = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;

  function cut(state, m) {
    state.s = state.s.slice(0, m.index) + ' ' + state.s.slice(m.index + m[0].length);
  }

  function hasDateInfo(s) {
    return RE.numDate.test(s) || RE.dayMon.test(s) || RE.monDay.test(s) || RE.inDays.test(s) ||
      RE.today.test(s) || RE.tonight.test(s) || RE.tomorrow.test(s) || RE.lusa.test(s) || RE.tulat.test(s) ||
      RE.weekday.test(s) || RE.nextWeek.test(s) || RE.periodNi.test(s);
  }

  // ---------- satu event ----------
  function parseOne(text, now) {
    const st = { s: ' ' + text + ' ' };
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let date = null, startMin = null, endMin = null, dur = null, priority = 0, looseDefault = null;
    let m;

    // Prioriti
    if ((m = RE.low.exec(st.s))) { priority = 3; cut(st, m); }
    while ((m = RE.high.exec(st.s))) { if (!priority) priority = 1; cut(st, m); }
    if (!priority && RE.highTopic.test(st.s)) priority = 1;
    if (!priority && RE.lowTopic.test(st.s)) priority = 3;

    // Tarikh
    if ((m = RE.numDate.exec(st.s))) {
      let y = m[3] ? Number(m[3]) : today.getFullYear();
      if (y < 100) y += 2000;
      const d = new Date(y, Number(m[2]) - 1, Number(m[1]));
      if (!m[3] && d < today) d.setFullYear(d.getFullYear() + 1);
      if (!isNaN(d)) date = d;
      cut(st, m);
    } else if ((m = RE.dayMon.exec(st.s)) || (m = RE.monDay.exec(st.s))) {
      const dayFirst = /^\d/.test(m[1]);
      const dd = Number(dayFirst ? m[1] : m[2]);
      const mm = MONTHS[(dayFirst ? m[2] : m[1]).toLowerCase()];
      const d = new Date(m[3] ? Number(m[3]) : today.getFullYear(), mm - 1, dd);
      if (!m[3] && d < today) d.setFullYear(d.getFullYear() + 1);
      date = d;
      cut(st, m);
    }
    if (!date && (m = RE.inDays.exec(st.s))) { date = addDays(today, Number(m[1] || m[2] || m[3])); cut(st, m); }
    if (!date && (m = RE.periodNi.exec(st.s))) {
      date = today;
      st.s = st.s.slice(0, m.index) + ' ' + m[1] + ' ' + st.s.slice(m.index + m[0].length);
    }
    if (!date && (m = RE.tonight.exec(st.s))) { date = today; looseDefault = 20 * 60; cut(st, m); }
    if (!date && (m = RE.today.exec(st.s))) { date = today; cut(st, m); }
    if (!date && (m = RE.tomorrow.exec(st.s))) { date = addDays(today, 1); cut(st, m); }
    if (!date && (m = RE.lusa.exec(st.s))) { date = addDays(today, 2); cut(st, m); }
    if (!date && (m = RE.tulat.exec(st.s))) { date = addDays(today, 3); cut(st, m); }
    if (!date && (m = RE.nextDay.exec(st.s))) {
      date = nextWeekDay(today, DAYS[m[1].toLowerCase()]);
      cut(st, m);
    }
    if (!date && (m = RE.weekday.exec(st.s))) {
      const dow = DAYS[m[2].toLowerCase()];
      if (m[4]) date = nextWeekDay(today, dow);
      else {
        const diff = (dow - today.getDay() + 7) % 7;
        date = addDays(today, diff === 0 && !m[1] && !m[3] ? 7 : diff);
      }
      cut(st, m);
    }
    if (!date && (m = RE.nextWeek.exec(st.s))) { date = addDays(today, 7); cut(st, m); }
    if (!date && (m = RE.nextMonth.exec(st.s))) {
      date = new Date(today.getFullYear(), today.getMonth() + 1, Math.min(today.getDate(), 28));
      cut(st, m);
    }

    // Tempoh
    if ((m = RE.durWords.exec(st.s))) {
      const w = m[1].toLowerCase();
      dur = /setengah\s+jam/.test(w) ? 30 : /sejam\s+setengah/.test(w) ? 90 : /sejam/.test(w) ? 60 : null;
      cut(st, m);
    } else if ((m = RE.durHour.exec(st.s))) {
      dur = Math.round(parseFloat(m[1].replace(',', '.')) * 60) + (m[2] ? 30 : 0);
      cut(st, m);
    } else if ((m = RE.durMin.exec(st.s))) {
      dur = Number(m[1]);
      cut(st, m);
    }

    // Masa
    if ((m = RE.range.exec(st.s)) && (m[1] || m[5] || m[9] || m[3] || m[7])) {
      const p2 = periodKey(m[9]);
      let p1 = periodKey(m[5]) || p2;
      let h2 = to24(m[6], p2 || '');
      let h1 = to24(m[2], p1 || '');
      if (!m[5] && h1 > h2) h1 = to24(m[2], 'am');
      if (!p2 && h2 < h1) h2 += 12;
      startMin = h1 * 60 + minutesOf(m[3], m[4]);
      endMin = h2 * 60 + minutesOf(m[7], m[8]);
      cut(st, m);
    } else if ((m = RE.withPeriod.exec(st.s))) {
      startMin = to24(m[1], periodKey(m[4])) * 60 + minutesOf(m[2], m[3]);
      cut(st, m);
    } else if ((m = RE.clock.exec(st.s))) {
      const h = Number(m[1]);
      startMin = (h >= 13 || h === 0 ? h : to24(h, '')) * 60 + Number(m[2]);
      cut(st, m);
    } else if ((m = RE.prefixed.exec(st.s))) {
      startMin = to24(m[1], '') * 60 + minutesOf(m[2], m[3]);
      cut(st, m);
    }
    if ((m = RE.loosePeriod.exec(st.s))) {
      if (startMin === null) {
        const k = periodKey(m[1]);
        looseDefault = { am: 9, noon: 13, pm: 16, night: 20 }[k] * 60;
      }
      cut(st, m);
    }
    if (startMin === null && looseDefault !== null) startMin = looseDefault;

    if (startMin !== null && (startMin < 0 || startMin >= 24 * 60)) startMin = null;
    if (startMin !== null) {
      if (endMin === null || endMin <= startMin) endMin = startMin + (dur || 60);
      if (endMin > 23 * 60 + 59) endMin = 23 * 60 + 59;
    }

    // Tarikh lalai
    if (!date) {
      date = today;
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (startMin !== null && startMin < nowMin) date = addDays(today, 1);
    }

    // Lokasi
    let location = '';
    if ((m = RE.location.exec(st.s))) {
      const loc = m[1].trim().replace(/[\s,.;:-]+$/, '');
      if (loc.length >= 2 && !/^(sini|situ|sana|mana)$/i.test(loc)) { location = loc; cut(st, m); }
    }

    return {
      title: cleanTitle(st.s),
      date: ymd(date),
      start: startMin === null ? '' : fmt(startMin),
      end: startMin === null ? '' : fmt(endMin),
      allDay: startMin === null,
      priority: priority || 2,
      location,
    };
  }

  // "Jumaat depan" = hari itu dalam minggu kalendar seterusnya (minggu mula Isnin)
  function nextWeekDay(today, dow) {
    const mondayIdx = (today.getDay() + 6) % 7;
    const thisMonday = addDays(today, -mondayIdx);
    return addDays(thisMonday, 7 + (dow + 6) % 7);
  }

  const LEAD = /^(?:aku|saya|sy|ak|i|kita|kami|ada|ade|kena|kene|nak|nk|mau|perlu|need\s+to|have\s+to|have|got|jangan\s+lupa|jgn\s+lupa|ingat|ingatkan\s+(?:aku|saya)|remind\s+me\s+to|reminder|pada|on|pukul|pkl|jam|pastu|lepas\s+tu|then|and|dan|nanti|ni|ini|hari|,|-|–|:)\s+/i;
  const TRAIL = /\s+(?:pada|on|at|pukul|pkl|jam|nanti|ni|ini|dan|and|hari|di|kat|dekat|,|-|–|:)$/i;

  function cleanTitle(s) {
    let t = ' ' + s.replace(/\s+/g, ' ').trim() + ' ';
    t = t.replace(/\s+([,.;:!?])/g, '$1').replace(/([,;:])(?:\s*[,;:])+/g, '$1');
    t = t.trim().replace(/^[\s,.;:!?–-]+|[\s,;:–-]+$/g, '');
    let prev;
    do { prev = t; t = (t + ' ').replace(LEAD, '').trim(); } while (t !== prev);
    do { prev = t; t = (' ' + t).replace(TRAIL, '').trim(); } while (t !== prev);
    t = t.replace(/^[\s,.;:!?–-]+|[\s,;:–-]+$/g, '').replace(/\s{2,}/g, ' ');
    if (!t) return 'Event';
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  // ---------- pecahkan ayat panjang ----------
  function split(text) {
    const norm = String(text || '')
      .replace(/\b([ap])\.\s?m\.?(?=\s|$|[,;])/gi, '$1m')
      .replace(/[‘’]/g, "'");
    const chunks = norm
      .split(/(?:[.;?\n]+(?=\s|$))|\s+(?:lepas\s*tu|selepas\s+itu|pastu|kemudian|and\s+then|then)\s+/i)
      .map((c) => c && c.trim())
      .filter(Boolean);
    const out = [];
    for (const chunk of chunks) {
      // koma / "dan" hanya pecah jika kedua-dua bahagian ada tarikh sendiri
      const parts = chunk.split(/(\s*,\s*|\s+(?:dan|and|&)\s+)/i);
      let cur = parts[0] || '', curHas = hasDateInfo(cur);
      for (let i = 1; i < parts.length; i += 2) {
        const sep = parts[i], next = parts[i + 1] || '';
        const nh = hasDateInfo(next);
        if (nh && curHas) { out.push(cur); cur = next; curHas = true; }
        else { cur += sep + next; curHas = curHas || nh; }
      }
      if (cur.trim()) out.push(cur.trim());
    }
    return out;
  }

  function parse(text, now) {
    now = now || new Date();
    return split(text)
      .map((c) => parseOne(c, now))
      .filter((e) => e.title && e.title !== 'Event' || e.start);
  }

  const api = { parse, parseOne, split, _to24: to24 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DiariParser = api;
})(typeof self !== 'undefined' ? self : this);
