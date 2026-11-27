/* 93rd Mississauga Scouts: the parts of the site that trusted editors change
   without touching code.
   - Alert banner (top of every page): "Alert" tab of the website Google Sheet
   - News and updates (Home, News page): "Updates" tab of the same Sheet
   - Events (Home "Coming up", Events page, one page per event): "Events" tab
   - Calendar (Events page): public Google Calendars
   Editors get access by being shared on the Sheet or a calendar.
   Everything is shown as plain text; links must start with https://. */
(function () {
  'use strict';

  var CONFIG = {
    // File > Share > Publish to web > (tab) > CSV. Leave '' until published.
    // Sheet "93rd Scouts website: news and alerts" (owner: Usman's Google account for now).
    updatesCsv: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRvb62Tah_waRFKTjU-Bnw_WbEW_BInDqUV9l17gMZK-emBgyCiRJ3UUxS086iMXAyKC_IZvnFEdgUa/pub?gid=0&single=true&output=csv',
    alertCsv: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRvb62Tah_waRFKTjU-Bnw_WbEW_BInDqUV9l17gMZK-emBgyCiRJ3UUxS086iMXAyKC_IZvnFEdgUa/pub?gid=1817506178&single=true&output=csv',
    eventsCsv: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRvb62Tah_waRFKTjU-Bnw_WbEW_BInDqUV9l17gMZK-emBgyCiRJ3UUxS086iMXAyKC_IZvnFEdgUa/pub?gid=1995710732&single=true&output=csv',
    // Public Google Calendars, in legend order.
    calendars: [
      { id: '4113e5d77a8f7989469026047fddd8e263b6dbae7af64b0bd9b95f1d81974ca9@group.calendar.google.com', name: 'Whole group', color: '#1c7a1f' },
      { id: 'b1ccfd945091dfc2cef9c216a39d4f07e50d0bcc7a5dc5964f83f09df8f29050@group.calendar.google.com', name: 'Scouts Troop', color: '#087F7E' },
      { id: 'db30ae406722b082778aa4f0e3ee54e23dda864b368e2554da592f06b76d44d5@group.calendar.google.com', name: 'Cub Pack', color: '#B4530A' }
    ],
    timeZone: 'America/Toronto',
    homeNewsCount: 3,
    newsPageCount: 30,
    homeEventsCount: 3,
    pastEventsCount: 8,
    groupEmail: '93rdmississaugascouts@gmail.com'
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
    p.push(compact ? 'showTabs=0&showNav=0&showDate=0' : 'showTabs=1&showNav=1&showDate=1');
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
      // Agenda (a list from today on) so the calendar never opens on an empty month.
      // Visitors can switch to Week or Month with the tabs.
      full.textContent = '';
      full.appendChild(iframe(embedSrc('AGENDA', false), '93rd Mississauga Scouts calendar', 560));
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


  /* ---------- events: Home "Coming up", Events page, one page per event ---------- */
  // Sheet tab "Events", one row per event. Columns (header row, any order):
  // ID, Show, Section, Title, Start date, End date, Time, Place, Address, Summary,
  // What to do, Sign-up link, Sign-up link text, Register by, Cost, What to bring,
  // Details, Still to confirm, Recap, Contact.
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var events = null; // null: still loading; false: could not load; [] or list: loaded

  function slugify(s) { return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dm(d) { return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function fmtRange(a, b) {
    if (!b || +b === +a) return dm(a) + ' ' + a.getFullYear();
    if (a.getFullYear() !== b.getFullYear()) return dm(a) + ' ' + a.getFullYear() + ' to ' + dm(b) + ' ' + b.getFullYear();
    if (a.getMonth() === b.getMonth()) return DAYS[a.getDay()] + ' ' + a.getDate() + ' to ' + dm(b) + ' ' + b.getFullYear();
    return dm(a) + ' to ' + dm(b) + ' ' + b.getFullYear();
  }
  function lines(text) {
    return (text || '').split(/\n+/).map(function (l) { return l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim(); })
      .filter(function (l) { return l; });
  }
  function secClass(sec) { return SECTION_CLASS[(sec || 'group').toLowerCase()] || 'group'; }
  function chip(sec) { return el('span', 'live-chip live-chip-' + secClass(sec), sec || 'Group'); }
  function isPast(ev) { return ev.end < today(); }

  function normEvent(r) {
    var s = parseDate(r['start date'] || r.date);
    if (!s || !(r.title || '').trim() || !yes(r.show)) return null;
    var e = parseDate(r['end date']);
    if (!e || e < s) e = s;
    return { id: slugify(r.id) || (slugify(r.title) + '-' + ymd(s)), r: r, start: s, end: e, section: (r.section || 'Group').trim() };
  }

  function dateBlock(ev) {
    var b = el('div', 'ev-date');
    b.setAttribute('aria-hidden', 'true');
    var s = ev.start, e = ev.end, m = MONTHS[s.getMonth()], d = String(s.getDate());
    if (+e !== +s) {
      if (e.getMonth() !== s.getMonth()) m += '–' + MONTHS[e.getMonth()];
      d += '–' + e.getDate();
    }
    b.appendChild(el('span', 'ev-m', m));
    b.appendChild(el('span', 'ev-d', d));
    return b;
  }

  function eventCard(ev, compact) {
    var r = ev.r, past = isPast(ev);
    var art = el('article', 'ev ev-' + secClass(ev.section) + (past ? ' ev-past' : ''));
    art.appendChild(dateBlock(ev));
    var body = el('div', 'ev-body');
    var meta = el('p', 'live-news-meta');
    meta.appendChild(chip(ev.section));
    meta.appendChild(el('span', null, fmtRange(ev.start, ev.end === ev.start ? null : ev.end) + (r.time ? ' · ' + r.time : '')));
    body.appendChild(meta);
    var h = el('h3'), a = el('a', null, r.title);
    a.href = '#event/' + ev.id;
    h.appendChild(a);
    body.appendChild(h);
    if (r.place) body.appendChild(el('p', 'ev-where', r.place));
    var sum = r.summary || (past ? lines(r.recap)[0] : '');
    if (sum) body.appendChild(el('p', 'ev-sum', sum));
    if (!past) {
      var facts = el('ul', 'ev-facts'), regBy = parseDate(r['register by']);
      if (r.cost && !compact) facts.appendChild(el('li', null, r.cost.split(',')[0]));
      if (r['register by']) facts.appendChild(el('li', 'ev-due', 'Register by ' + (regBy ? dm(regBy) : r['register by'])));
      if (facts.childNodes.length) body.appendChild(facts);
    }
    var more = el('span', 'ev-more', past ? 'What we did' : (!compact && r['what to do'] ? 'Details and what to do' : 'Details'));
    more.setAttribute('aria-hidden', 'true');
    body.appendChild(more);
    art.appendChild(body);
    return art;
  }

  function fillList(box, list, compact, emptyText) {
    if (!box) return;
    box.textContent = '';
    if (!list.length) { box.appendChild(el('p', 'live-empty', emptyText)); return; }
    var wrap = el('div', 'ev-list' + (compact ? ' ev-compact' : ' ev-grid'));
    list.forEach(function (ev) { wrap.appendChild(eventCard(ev, compact)); });
    box.appendChild(wrap);
  }

  function renderEventLists() {
    var home = $('live-events-home'), up = $('live-events-upcoming'), past = $('live-events-past');
    if (events === false) {
      [[home, 'Events could not load just now. The Events page has the calendar.'],
       [up, 'Events could not load just now. The calendar below still shows the dates.'],
       [past, 'Events could not load just now.']].forEach(function (x) {
        if (x[0]) { x[0].textContent = ''; x[0].appendChild(el('p', 'live-empty', x[1])); }
      });
      return;
    }
    var t = today(), yearAgo = new Date(t.getFullYear() - 1, t.getMonth(), t.getDate());
    var upcoming = events.filter(function (e) { return e.end >= t; }).sort(function (a, b) { return a.start - b.start; });
    var recent = events.filter(function (e) { return e.end < t && e.end >= yearAgo; }).sort(function (a, b) { return b.start - a.start; });
    fillList(home, upcoming.slice(0, CONFIG.homeEventsCount), true, 'Nothing new is scheduled yet. See the Events page for regular meetings.');
    fillList(up, upcoming, false, 'Nothing is scheduled right now. Regular meetings are listed below.');
    fillList(past, recent.slice(0, CONFIG.pastEventsCount), false, 'Recent events will appear here.');
  }

  function section(parent, title) {
    parent.appendChild(el('h2', null, title));
    return parent;
  }
  function paras(parent, text) { lines(text).forEach(function (l) { parent.appendChild(el('p', null, l)); }); }
  function list(parent, text, ordered) {
    var ls = el(ordered ? 'ol' : 'ul', 'ev-steps');
    lines(text).forEach(function (l) { ls.appendChild(el('li', null, l)); });
    parent.appendChild(ls);
  }
  function mailLink(text) {
    var m = (text || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    var span = el('span');
    if (!m) { span.textContent = text; return span; }
    var i = text.indexOf(m[0]);
    if (i > 0) span.appendChild(document.createTextNode(text.slice(0, i)));
    var a = el('a', null, m[0]);
    a.href = 'mailto:' + m[0];
    span.appendChild(a);
    if (i + m[0].length < text.length) span.appendChild(document.createTextNode(text.slice(i + m[0].length)));
    return span;
  }

  function renderEventPage() {
    var box = $('live-event'), m = location.hash.match(/^#event\/(.+)$/);
    if (!box || !m || events === null) return;
    var id = decodeURIComponent(m[1]);
    var ev = events ? events.filter(function (e) { return e.id === id; })[0] : null;
    box.textContent = '';
    var back = el('p', 'ev-back'), ba = el('a', null, '← All events');
    ba.href = '#events';
    back.appendChild(ba);
    box.appendChild(back);
    if (!ev) {
      box.appendChild(el('h1', null, events === false ? 'Events could not load' : 'Event not found'));
      box.appendChild(el('p', 'lede', events === false
        ? 'Please try again in a few minutes.'
        : 'This event may have moved or been removed. All current events are on the Events page.'));
      document.title = 'Events · 93rd Mississauga Scouts';
      return;
    }
    var r = ev.r, past = isPast(ev);
    var head = el('header', 'ev-head ev-' + secClass(ev.section));
    var meta = el('p', 'live-news-meta');
    meta.appendChild(chip(ev.section));
    meta.appendChild(el('span', null, past ? 'Recent event' : 'Upcoming event'));
    head.appendChild(meta);
    head.appendChild(el('h1', null, r.title));
    if (r.summary) head.appendChild(el('p', 'lede', r.summary));
    box.appendChild(head);

    var layout = el('div', 'ev-layout'), main = el('div', 'ev-main'), side = el('aside', 'ev-key box');
    side.setAttribute('aria-label', 'At a glance');
    side.appendChild(el('h2', null, 'At a glance'));
    var dl = el('dl');
    function fact(k, v) {
      if (!v) return;
      dl.appendChild(el('dt', null, k));
      var dd = el('dd');
      if (typeof v === 'string') dd.textContent = v; else dd.appendChild(v);
      dl.appendChild(dd);
    }
    fact('When', fmtRange(ev.start, ev.end === ev.start ? null : ev.end));
    fact('Time', r.time);
    if (r.place || r.address) {
      var where = el('span');
      if (r.place) where.appendChild(el('span', 'ev-place', r.place));
      if (r.address) {
        if (r.place) where.appendChild(el('br'));
        var map = el('a', null, r.address);
        map.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(r.address);
        map.target = '_blank'; map.rel = 'noopener';
        where.appendChild(map);
      }
      fact('Where', where);
    }
    fact('Cost', r.cost);
    if (!past && r['register by']) {
      var rb = parseDate(r['register by']);
      fact('Register by', rb ? dm(rb) + ' ' + rb.getFullYear() : r['register by']);
    }
    fact('Questions', mailLink(r.contact || CONFIG.groupEmail));
    side.appendChild(dl);
    var signup = safeUrl(r['sign-up link']);
    if (signup && !past) {
      var sb = el('a', 'btn pri', (r['sign-up link text'] || 'Sign up') + ' (opens in a new tab)');
      sb.href = signup; sb.target = '_blank'; sb.rel = 'noopener';
      side.appendChild(sb);
    }

    if (past && r.recap) { section(main, 'What we did'); paras(main, r.recap); }
    if (!past && r['what to do']) { section(main, 'What to do'); list(main, r['what to do'], true); }
    if (r.details) { section(main, past ? 'About the event' : 'Details'); paras(main, r.details); }
    if (!past && r['what to bring']) { section(main, 'What to bring'); list(main, r['what to bring'], false); }
    if (!past && r['still to confirm']) {
      var tbc = el('div', 'ev-tbc');
      tbc.appendChild(el('b', null, 'Still to be confirmed: '));
      tbc.appendChild(document.createTextNode(r['still to confirm'] + ' We will post it here and tell families.'));
      main.appendChild(tbc);
    }
    if (!main.childNodes.length && r.summary) paras(main, r.summary);
    if (!past) {
      var cal = el('p', 'ev-cal');
      cal.appendChild(document.createTextNode('Dates also appear on the group calendar. '));
      var ca = el('a', null, 'Add the calendar to your phone');
      ca.href = '#add-calendar';
      cal.appendChild(ca);
      main.appendChild(cal);
    }
    layout.appendChild(main);
    layout.appendChild(side);
    box.appendChild(layout);
    document.title = r.title + ' · 93rd Mississauga Scouts';
  }

  function loadEvents() {
    getCsv(CONFIG.eventsCsv).then(function (rows) {
      events = rows === null ? false : rows.map(normEvent).filter(Boolean);
      renderEventLists();
      renderEventPage();
    });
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
    loadEvents();
    window.addEventListener('hashchange', renderEventPage);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
