/* 93rd Mississauga Scouts: the parts of the site that trusted editors change
   without touching code.
   - Alert banner (top of every page): "Alert" tab of the website Google Sheet
   - News and updates (Home, News page): "Updates" tab of the same Sheet
   - Calendar (Home, Calendar page): public Google Calendars
   Editors get access by being shared on the Sheet or a calendar.
   Everything is shown as plain text; links must start with https://. */
(function () {
  'use strict';

  var CONFIG = {
    // File > Share > Publish to web > (tab) > CSV. Leave '' until published.
    // Sheet "93rd Scouts website: news and alerts" (owner: Usman's Google account for now).
    updatesCsv: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRvb62Tah_waRFKTjU-Bnw_WbEW_BInDqUV9l17gMZK-emBgyCiRJ3UUxS086iMXAyKC_IZvnFEdgUa/pub?gid=0&single=true&output=csv',
    alertCsv: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRvb62Tah_waRFKTjU-Bnw_WbEW_BInDqUV9l17gMZK-emBgyCiRJ3UUxS086iMXAyKC_IZvnFEdgUa/pub?gid=1817506178&single=true&output=csv',
    // Public Google Calendars, in legend order.
    calendars: [
      { id: '4113e5d77a8f7989469026047fddd8e263b6dbae7af64b0bd9b95f1d81974ca9@group.calendar.google.com', name: 'Whole group', color: '#1c7a1f' },
      { id: 'b1ccfd945091dfc2cef9c216a39d4f07e50d0bcc7a5dc5964f83f09df8f29050@group.calendar.google.com', name: 'Scouts Troop', color: '#087F7E' },
      { id: 'db30ae406722b082778aa4f0e3ee54e23dda864b368e2554da592f06b76d44d5@group.calendar.google.com', name: 'Cub Pack', color: '#B4530A' }
    ],
    timeZone: 'America/Toronto',
    homeNewsCount: 3,
    newsPageCount: 30
  };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function safeUrl(u) {
    u = (u || '').trim();
    if (!/^https:\/\/[^\s]+$/i.test(u)) return '';
    try { return new URL(u).href; } catch (e) { return ''; }
  }
  function yes(v) {
    v = (v || '').trim().toLowerCase();
    return v === '' || v === 'yes' || v === 'y' || v === 'true' || v === 'show';
  }

  // Small CSV parser (quotes, commas and line breaks inside quotes).
  function parseCsv(text) {
    var rows = [], row = [], cell = '', q = false, i, c;
    text = text.replace(/^﻿/, '');
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    return rows.slice(1).filter(function (r) { return r.join('').trim() !== ''; }).map(function (r) {
      var o = {};
      head.forEach(function (h, j) { o[h] = (r[j] || '').trim(); });
      return o;
    });
  }

  // Dates typed as 2026-11-26, 26/11/2026, 11/26/2026 or "26 Nov 2026".
  function parseDate(s) {
    s = (s || '').trim();
    var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) {
      var a = +m[1], b = +m[2];
      // Sheets in Canada/US export M/D/YYYY; if the first number can't be a month, read D/M.
      return a > 12 ? new Date(+m[3], b - 1, a) : new Date(+m[3], a - 1, b);
    }
    var d = new Date(s);
    return isNaN(d) ? null : d;
  }
  function fmtDate(d) {
    return d ? d.toLocaleDateString('en-CA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';
  }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }

  function getCsv(url) {
    if (!url) return Promise.resolve(null);
    var sep = url.indexOf('?') < 0 ? '?' : '&';
    return fetch(url + sep + 't=' + Math.floor(Date.now() / 60000), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(parseCsv)
      .catch(function () { return null; });
  }

  /* ---------- alert banner ---------- */
  function renderAlert(rows) {
    var box = $('live-alert');
    if (!box || !rows) return;
    var t = today();
    var row = rows.filter(function (r) {
      if (!r.message || !yes(r.show)) return false;
      var until = parseDate(r['show until']);
      return !until || until >= t;
    })[0];
    if (!row) return;
    var wrap = el('div', 'wrap');
    wrap.appendChild(el('span', 'live-alert-msg', row.message));
    var link = safeUrl(row.link);
    if (link) {
      var a = el('a', null, row['link text'] || 'Details');
      a.href = link; a.rel = 'noopener';
      wrap.appendChild(document.createTextNode(' '));
      wrap.appendChild(a);
    }
    box.textContent = '';
    box.appendChild(wrap);
    box.hidden = false;
  }

  /* ---------- news and updates ---------- */
  var SECTION_CLASS = { beavers: 'beavers', cubs: 'cubs', troop: 'troop', scouts: 'troop', venturers: 'vent', rovers: 'rovers', group: 'group' };

  function newsItem(r) {
    var li = el('li', 'live-news-item');
    var meta = el('p', 'live-news-meta');
    var sec = (r.section || 'Group').trim();
    var chip = el('span', 'live-chip live-chip-' + (SECTION_CLASS[sec.toLowerCase()] || 'group'), sec);
    meta.appendChild(chip);
    if (r._date) meta.appendChild(el('time', null, fmtDate(r._date)));
    li.appendChild(meta);
    li.appendChild(el('h3', null, r.title || 'Update'));
    if (r.message) {
      r.message.split(/\n+/).forEach(function (p) { if (p.trim()) li.appendChild(el('p', null, p.trim())); });
    }
    var link = safeUrl(r.link);
    if (link) {
      var a = el('a', 'more', r['link text'] || 'More details');
      a.href = link; a.rel = 'noopener';
      li.appendChild(a);
    }
    return li;
  }

  function renderNews(rows) {
    var targets = [
      { id: 'live-news-home', n: CONFIG.homeNewsCount },
      { id: 'live-news-all', n: CONFIG.newsPageCount }
    ];
    var items = (rows || []).filter(function (r) { return (r.title || r.message) && yes(r.show); })
      .map(function (r) { r._date = parseDate(r.date); return r; })
      .filter(function (r) { return !r._date || r._date <= new Date(); })
      .sort(function (a, b) { return (b._date || 0) - (a._date || 0); });
    targets.forEach(function (t) {
      var box = $(t.id);
      if (!box) return;
      box.textContent = '';
      if (!items.length) {
        box.appendChild(el('p', 'live-empty', rows === null && CONFIG.updatesCsv
          ? 'News could not load just now. Please try again later.'
          : 'No news posted right now. The calendar shows what is coming up.'));
        return;
      }
      var ul = el('ul', 'live-news');
      items.slice(0, t.n).forEach(function (r) { ul.appendChild(newsItem(r)); });
      box.appendChild(ul);
    });
  }

  /* ---------- calendar ---------- */
  function embedSrc(mode, compact) {
    var p = ['ctz=' + encodeURIComponent(CONFIG.timeZone), 'mode=' + mode, 'showTitle=0', 'showPrint=0',
      'showTz=0', 'showCalendars=0', 'wkst=1', 'bgcolor=%23ffffff'];
    p.push(compact ? 'showTabs=0&showNav=0&showDate=0' : 'showTabs=1');
    CONFIG.calendars.forEach(function (c) {
      p.push('src=' + encodeURIComponent(c.id));
      if (c.color) p.push('color=' + encodeURIComponent(c.color));
    });
    return 'https://calendar.google.com/calendar/embed?' + p.join('&');
  }
  function iframe(src, title, height) {
    var f = document.createElement('iframe');
    f.src = src; f.title = title; f.loading = 'lazy';
    f.style.height = height + 'px';
    f.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
    return f;
  }
  function icsUrl(id) { return 'https://calendar.google.com/calendar/ical/' + encodeURIComponent(id) + '/public/basic.ics'; }

  function renderCalendar() {
    var home = $('live-cal-home'), full = $('live-cal-full'), add = $('live-cal-add'), legend = $('live-cal-legend');
    if (!CONFIG.calendars.length) {
      [home, full].forEach(function (b) {
        if (b) { b.textContent = ''; b.appendChild(el('p', 'live-empty', 'The calendar is being set up. Please check back soon.')); }
      });
      return;
    }
    if (home) { home.textContent = ''; home.appendChild(iframe(embedSrc('AGENDA', true), 'Coming up: 93rd Mississauga Scouts calendar', 340)); }
    if (full) {
      var wide = window.matchMedia('(min-width: 760px)').matches;
      full.textContent = '';
      full.appendChild(iframe(embedSrc(wide ? 'MONTH' : 'AGENDA', false), '93rd Mississauga Scouts calendar', wide ? 640 : 520));
    }
    if (legend) {
      legend.textContent = '';
      CONFIG.calendars.forEach(function (c) {
        var s = el('span', null, c.name);
        s.style.setProperty('--k', c.color || '#1c7a1f');
        legend.appendChild(s);
      });
    }
    if (add) {
      add.textContent = '';
      CONFIG.calendars.forEach(function (c) {
        var li = el('li');
        li.appendChild(el('b', null, c.name));
        var links = [
          ['Google Calendar', 'https://calendar.google.com/calendar/u/0?cid=' + btoa(c.id).replace(/=+$/, '')],
          ['iPhone or Mac', icsUrl(c.id).replace(/^https:/, 'webcal:')],
          ['Outlook', 'https://outlook.live.com/calendar/0/addfromweb?url=' + encodeURIComponent(icsUrl(c.id)) + '&name=' + encodeURIComponent('93rd Scouts · ' + c.name)]
        ];
        var ul = el('ul');
        links.forEach(function (l) {
          var a = el('a', null, 'Add to ' + l[0]);
          a.href = l[1]; a.rel = 'noopener';
          if (l[1].indexOf('https:') === 0) a.target = '_blank';
          var i = el('li'); i.appendChild(a); ul.appendChild(i);
        });
        li.appendChild(ul);
        add.appendChild(li);
      });
    }
  }

  /* ---------- volunteer interest form: opens the visitor's email app ---------- */
  function wireForm() {
    var form = $('interestForm');
    if (!form) return;
    var fresh = form.cloneNode(true); // drops the old preview-only handler
    form.parentNode.replaceChild(fresh, form);
    fresh.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = function (n) { var f = fresh.elements[n]; return f ? f.value.trim() : ''; };
      var status = $('formStatus');
      if (!v('first') || !v('email')) {
        status.textContent = 'Please add your first name and email.';
        return;
      }
      var body = 'First name: ' + v('first') + '\nEmail: ' + v('email') + '\nRoles of interest: ' + v('roles') + '\nSkills or experience: ' + v('skills') + '\n';
      location.href = 'mailto:93rdmississaugascouts@gmail.com?subject=' + encodeURIComponent('Volunteer interest: ' + v('first')) + '&body=' + encodeURIComponent(body);
      status.textContent = 'Your email app should open with this message ready. Press Send to finish. If nothing opened, email 93rdmississaugascouts@gmail.com.';
    });
  }

  function start() {
    wireForm();
    renderCalendar();
    getCsv(CONFIG.alertCsv).then(renderAlert);
    getCsv(CONFIG.updatesCsv).then(renderNews);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
