/* Reader: a contents page and a section view, routed on a plain #name hash.
 *
 * The book is made of sections. Each section is one scrolling page with one
 * main idea, its figure and its exercises. Sections are grouped into chapters.
 * A chapter is one HTML fragment file, fetched by relative path, that holds
 * <section class="section" data-id="s4-1" data-title="..."> elements.
 *
 * Section ids are those of CURRICULUM.md and never change, whatever number the section shows:
 *   #contents   #s5-1 (shown as 2.1)   #s0-1 (prologue)   #sp-1 (a puzzle section)   #puzzles (the puzzle room)
 * Chapter ids do not change either: c5 is shown as Chapter 2 and c6 as Chapter 3 (restructure of 2026-11-30).
 * Ids of sections that were merged into another, and routes of the first prototype, redirect: see MOVED and LEGACY.
 * Sections marked typed are those of Chapter 1 from "Words" on: there the reader types words (see data-words below). */
(function () {
  'use strict';

  var BOOK_TITLE = 'The Reset Word';

  function S(id, title, typed) { return { id: id, title: title, typed: !!typed }; }

  /* Every chapter has a file. (A chapter without one would be listed as planned.)
   * The third argument of S marks a section in which words are typed and there are no letter buttons. */
  var CHAPTERS = [
    { id: 'c0', num: 'P', label: 'Prologue', file: 'chapters/00-prologue.html',
      title: 'Puzzles in the dark',
      blurb: 'A TV with a black screen, a robot in a dark corridor, a ball under three cups, a train in the fog, a hamster in its tubes. Fourteen puzzles about finding out where something is without ever looking, and one drawing that fits them all.',
      sections: [S('sp-1', 'Lost in the dark'), S('s0-1', 'The belt without sensors'),
        S('sp-2', 'Moves that only get ready'), S('sp-3', 'Tubes, mazes and longer plans'), S('s0-3', 'One drawing that fits every puzzle')] },
    { id: 'c1', num: 1, file: 'chapters/01-machines-and-words.html',
      title: 'Machines and words',
      blurb: 'A machine as a table and as a diagram. Then buttons pressed in sequence: one token, all tokens at once, and four puzzles whose answers you type.',
      sections: [S('s1-2', 'A machine, as a table and as a diagram'), S('s2-1', 'Words', true), S('s2-3', 'All tokens at once', true), S('s2-4', 'Four puzzles with long answers', true)] },
    { id: 'c5', num: 2, file: 'chapters/02-resetting.html',
      title: 'Resetting a machine',
      blurb: 'Reset words, the map of sets, and why it is enough to look at two tokens at a time. Then seven puzzles: can it be done?',
      sections: [S('s5-1', 'Reset words'), S('s5-2', 'The map of sets'), S('s5-3', 'Pairs are enough'), S('s5-4', 'How fast pairs merge'), S('s5-6', 'Can it be done? Seven puzzles')] },
    { id: 'c6', num: 3, file: 'chapters/03-cerny.html',
      title: 'The Černý conjecture',
      blurb: 'You design puzzles, and a perfect solver solves them. How hard can you make them? The round building needs 9 moves with 4 rooms and 25 with 6. Then a tour of the places where reset words turn up: factories, a haunted house, beeping radios, a town of coloured roads. Nobody has found a harder design than the round building, and nobody has proved that none exists. At the end, a challenge: beat a famous guess by one move.',
      sections: [S('s6-1', 'The designer and the solver'), S('s6-2', 'The round building in every size'), S('s6-5', 'Where reset words turn up'), S('s6-3', 'What is known'), S('s6-6', 'A designer’s challenge')] },
    { id: 'cr', num: 'R', label: 'Puzzle room', file: 'chapters/04-puzzle-room.html',
      title: 'All the puzzles',
      blurb: 'Every puzzle of the book in one place, with the stars you have earned.',
      sections: [S('puzzles', 'The puzzle room')] },
    { part: 'Side trips' },
    { id: 'ta', num: 'A', label: 'Side trip A', file: 'chapters/side-a-yes-or-no.html',
      title: 'Machines that answer yes or no',
      blurb: 'Machines with a start state and yes-states, missing arrows, and machines with a choice. Connects to Section 1.1.',
      sections: [S('s3-1', 'Yes or no'), S('s3-2', 'A state is a memory'), S('s3-3', 'Missing arrows'), S('s3-4', 'Machines with a choice')] },
    { id: 'tb', num: 'B', label: 'Side trip B', file: 'chapters/side-b-loops.html',
      title: 'Every run ends in a loop',
      blurb: 'One button, pressed again and again. Connects to Sections 1.3 and 2.2.',
      sections: [S('s4-1', 'Every run ends in a loop')] },
    { id: 'tc', num: 'C', label: 'Side trip C', file: 'chapters/side-c-sets.html',
      title: 'Two machines side by side, and machines whose states are sets',
      blurb: 'The textbook ideas behind the pairs of Section 2.3 and the map of sets of Section 2.2.',
      sections: [S('s4-2', 'Two machines side by side'), S('s4-3', 'Machines whose states are sets')] },
    { id: 'td', num: 'D', label: 'Side trip D', file: 'chapters/side-d-colouring.html',
      title: 'The colouring game',
      blurb: 'A game that decides whether a machine can be reset. Connects to Sections 2.3 and 2.4.',
      sections: [S('s5-5', 'The colouring game')] }
  ];

  /* Restructure of 2026-11-30. Sections that were merged into another section, and the
   * chapter names of the chapters that were merged or became side trips. */
  var MOVED = { 's0-2': 's0-1', 's1-1': 's1-2', 's1-3': 's1-2', 's2-2': 's2-1' };
  var MOVED_NAMES = { c2: 's2-1', c3: 's3-1', c4: 's4-1' };

  /* Routes of the first prototype. Its Chapter 1 held what are now Chapter 1 and side trip A,
   * and its Chapter 2 what are now Chapters 2 and 3. Where an old name is also a
   * section id of today, the section wins in the address bar; the saved reading place is
   * translated with the whole table (see migrate). The values are ids of the scheme
   * before the restructure, so they are passed through MOVED as well. */
  var LEGACY = {
    's0-1': 's0-1', 's0-2': 's0-2', 's0-3': 's0-3', 's0-4': 's0-3', 's0-5': 's0-3',
    's1-1': 's1-2', 's1-2': 's1-2', 's1-3': 's2-1', 's1-4': 's3-1', 's1-5': 's3-2', 's1-6': 's3-2', 's1-7': 's3-3', 's1-8': 's1-1',
    's2-1': 's2-3', 's2-2': 's2-3', 's2-3': 's5-1', 's2-4': 's5-1', 's2-5': 's5-2', 's2-6': 's6-2', 's2-7': 's6-1', 's2-8': 's6-3', 's2-9': 's6-3',
    /* parked for a later volume: they lead to the last section of Part I */
    's6-4': 's6-3', 'sb-1': 's6-3', 'sb-2': 's6-3', 'sb-3': 's6-3', 'sb-4': 's6-3', 'sb-5': 's6-3'
  };
  var LEGACY_NAMES = { prologue: 'sp-1', ch1: 's1-2', ch2: 's2-3', ch3: 's4-1', bridge: 's6-3', cb: 's6-3', c7: 's6-3', c8: 's6-3', 'puzzle-room': 'puzzles' };
  function moved(id) { return MOVED[id] || id; }

  var view = document.getElementById('view');
  var where = document.getElementById('bar-where');
  var cache = {};
  var loadToken = 0;

  /* Every written section in reading order: { ch, n, route, num, title } */
  var SECTIONS = [];
  CHAPTERS.forEach(function (ch) {
    if (!ch.file) return;
    ch.sections.forEach(function (sec, i) {
      SECTIONS.push({ ch: ch, n: i + 1, route: sec.id, num: (ch.sec || ch.num) + '.' + (i + 1), title: sec.title, typed: sec.typed });
    });
  });

  /* The reader's place is a convenience kept in this browser only. */
  var PLACE_KEY = 'reset-word-place', SEEN_KEY = 'reset-word-seen', SCHEME_KEY = 'reset-word-ids', SCHEME = 'restructure-2026-11-30';
  /* A place saved by the first prototype uses its section numbers: translate it once. */
  (function migrate() {
    try {
      var scheme = localStorage.getItem(SCHEME_KEY);
      if (scheme === SCHEME) return;
      var first = scheme !== 'curriculum';   /* no scheme: ids of the first prototype */
      var tr = function (r) { return first ? (LEGACY[r] ? moved(LEGACY[r]) : null) : moved(r); };
      var place = localStorage.getItem(PLACE_KEY);
      if (place && tr(place)) localStorage.setItem(PLACE_KEY, tr(place));
      /* a merged section counts as read if any of its old parts was read; old ids are kept as well */
      var seen = {};
      (JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') || []).forEach(function (r) {
        if (!first) seen[r] = true;
        if (tr(r)) seen[tr(r)] = true;
      });
      localStorage.setItem(SEEN_KEY, JSON.stringify(Object.keys(seen)));
      localStorage.setItem(SCHEME_KEY, SCHEME);
    } catch (e) { /* storage unavailable */ }
  })();
  function recall() {
    var out = { place: null, seen: {} };
    try {
      out.place = localStorage.getItem(PLACE_KEY);
      (JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') || []).forEach(function (r) { out.seen[r] = true; });
    } catch (e) { /* storage unavailable: the book works without it */ }
    return out;
  }
  function remember(route) {
    try {
      var seen = recall().seen;
      seen[route] = true;
      localStorage.setItem(PLACE_KEY, route);
      localStorage.setItem(SEEN_KEY, JSON.stringify(Object.keys(seen)));
    } catch (e) { /* ignore */ }
  }

  var MATH = {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false }
    ],
    macros: {
      '\\la': '\\htmlClass{am-l0}{a}',
      '\\lb': '\\htmlClass{am-l1}{b}',
      '\\rt': '\\operatorname{rt}'
    },
    trust: function (ctx) { return ctx.command === '\\htmlClass'; },
    strict: false,
    throwOnError: false
  };

  var SLOTS = { a: 0, b: 1, c: 2, d: 3, '0': 0, '1': 1, p: 3, t: 0, g: 1 };

  /* Colour every letter of a word the same way the figures do. */
  function colourWords(scope) {
    var nodes = scope.querySelectorAll('.w');
    for (var i = 0; i < nodes.length; i++) {
      var text = nodes[i].textContent, html = '';
      for (var j = 0; j < text.length; j++) {
        var s = SLOTS[text[j]];
        html += s == null ? text[j] : '<span class="am-l' + s + '">' + text[j] + '</span>';
      }
      nodes[i].innerHTML = html;
    }
  }

  function enhance(scope) {
    colourWords(scope);
    if (window.renderMathInElement) {
      try { window.renderMathInElement(scope, MATH); } catch (e) { /* leave the source text */ }
    }
    ['Automata', 'Parts', 'Warmups', 'Puzzles'].forEach(function (name) {
      try { if (window[name] && window[name].mountAll) window[name].mountAll(scope); } catch (e) { /* one broken figure must not stop the page */ }
    });
    wirePanels(scope);
    placeBonus(scope);
  }

  /* The panels "Show Me The Math": one folded <details class="maths"> at the end of a section
   * (shown beside the section on a wide screen, see book.css).
   * A panel is open if the reader opened it in that section, or else if the switch in the top bar is on.
   * The switch opens or closes every panel and forgets the choices made section by section.
   * The choice is kept in this browser only; without storage it lasts until the page is closed. */
  var MATHS_KEY = 'reset-word-maths';
  var maths = { all: false, sec: {} };
  try {
    var savedMaths = JSON.parse(localStorage.getItem(MATHS_KEY) || 'null');
    if (savedMaths && typeof savedMaths === 'object') {
      maths.all = !!savedMaths.all;
      if (savedMaths.sec && typeof savedMaths.sec === 'object') maths.sec = savedMaths.sec;
    }
  } catch (e) { /* storage unavailable */ }
  var mathsToggle = document.getElementById('maths-toggle');
  function saveMaths() {
    try { localStorage.setItem(MATHS_KEY, JSON.stringify(maths)); } catch (e) { /* ignore */ }
  }
  function panelOpen(id) {
    return Object.prototype.hasOwnProperty.call(maths.sec, id) ? !!maths.sec[id] : maths.all;
  }
  function showToggle() {
    if (!mathsToggle) return;
    mathsToggle.setAttribute('aria-pressed', maths.all ? 'true' : 'false');
    mathsToggle.textContent = maths.all ? 'Hide The Math' : 'Show Me The Math';
  }
  /* On a wide screen the panel stands beside the section and stays in view (book.css).
     Its body is placed below its heading, so the style sheet needs the height of the heading. */
  function headHeight(p) {
    var sum = p.querySelector('summary');
    if (!sum) return;
    function set() { if (sum.offsetHeight) p.style.setProperty('--maths-head', sum.offsetHeight + 'px'); }
    set();
    if (window.ResizeObserver) new ResizeObserver(set).observe(sum);
  }
  /* Bonus questions (<aside class="bonus">) stand above the panel in that column on a wide screen.
     Each card is told where it starts, and the panel is told where the cards end. */
  function placeBonus(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('section.section'), function (sec) {
      var cards = Array.prototype.filter.call(sec.children, function (e) { return e.classList.contains('bonus'); });
      if (!cards.length || !window.ResizeObserver) return;
      function place() {
        var top = 0;
        cards.forEach(function (c) { c.style.setProperty('--bonus-top', top + 'px'); top += c.offsetHeight + 14; });
        sec.style.setProperty('--side-top', top + 'px');
      }
      place();
      sec.classList.add('side-ready');
      var ro = new ResizeObserver(place);
      cards.forEach(function (c) { ro.observe(c); });
    });
  }
  function wirePanels(scope) {
    var panels = scope.querySelectorAll('details.maths');
    Array.prototype.forEach.call(panels, function (p) {
      var id = p.getAttribute('data-panel');
      p.open = panelOpen(id);
      headHeight(p);
      p.addEventListener('toggle', function () {
        if (p.open === panelOpen(id)) return;   /* set by the page, not by the reader */
        maths.sec[id] = p.open;
        saveMaths();
      });
    });
  }
  if (mathsToggle) {
    mathsToggle.addEventListener('click', function () {
      maths.all = !maths.all;
      maths.sec = {};
      saveMaths();
      showToggle();
      Array.prototype.forEach.call(document.querySelectorAll('details.maths'), function (p) { p.open = maths.all; });
    });
  }
  showToggle();

  function roomStars() {
    var P = window.Puzzles, sum = 0;
    if (!P) return 'all the puzzles';
    P.data.forEach(function (p) { sum += P.starsOf(p.id); });
    return sum + ' of ' + 3 * P.data.length + ' stars';
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function showContents() {
    loadToken++;
    document.title = BOOK_TITLE;
    where.textContent = 'A puzzle book about the Černý conjecture';
    var mem = recall();
    var placeSec = null;
    SECTIONS.forEach(function (s) { if (s.route === mem.place) placeSec = s; });

    var items = CHAPTERS.map(function (c) {
      if (c.part) return '<li class="part">' + esc(c.part) + '</li>';
      var headInner = '<span class="num">' + (c.label ? '' : c.num) + '</span><span class="t">' +
        (c.label ? '<span class="pre">' + esc(c.label) + '</span> ' : '') + esc(c.title) +
        (c.file ? '' : '<span class="tag">planned</span>') + '</span><span class="d">' + esc(c.blurb) + '</span>';
      if (!c.file) return '<li' + (c.star ? ' class="star"' : '') + '><div class="stub">' + headInner + '</div></li>';
      var secs = c.sections.map(function (sec, i) {
        var route = sec.id, title = sec.title;
        var here = route === mem.place;
        return '<li class="' + (mem.seen[route] ? 'seen' : '') + (here ? ' here' : '') + '"><a href="#' + route + '">' +
          '<span class="sn">' + (c.sec || c.num) + '.' + (i + 1) + '</span><span class="st">' + esc(title) + '</span>' +
          (here ? '<span class="tag here-tag">you are here</span>' : (mem.seen[route] ? '<span class="tick" aria-label="read">✓</span>' : '')) +
          '</a></li>';
      }).join('');
      return '<li' + (c.star ? ' class="star"' : '') + '><a class="ch" href="#' + c.sections[0].id + '">' + headInner + '</a><ol class="sections">' + secs + '</ol></li>';
    }).join('');

    var start = placeSec
      ? '<a class="start" href="#' + placeSec.route + '">Continue reading: ' + placeSec.num + ' ' + esc(placeSec.title) + ' →</a>'
      : '<a class="start" href="#sp-1">Start with the first puzzles →</a>';

    view.innerHTML =
      '<div class="home-head">' +
        '<p class="home-kicker">A puzzle book about the Černý conjecture</p>' +
        '<h1>The Reset Word</h1>' +
        '<p class="home-lede">Something is hidden: a robot in a dark building, a ball under a cup, a train in the fog. ' +
        'You cannot look. Can you still find moves after which you are certain where it is? And how many moves must that take? ' +
        'The second question has been open for about sixty years.</p>' +
        '<p class="home-byline">A book of puzzles to play, for children and for grown-ups. You need no mathematics to begin. ' +
        'By the end you will understand a famous unsolved problem, the Černý conjecture.</p>' +
        '<p>' + start + ' <a class="start alt" href="#puzzles">Puzzle room: ' + roomStars() + '</a></p>' +
      '</div>' +
      '<h2 class="contents-h">Contents</h2>' +
      '<ol class="contents">' + items + '</ol>' +
      '<p style="margin-top:2rem;color:var(--muted);font-size:0.975rem">The book ends with the question itself: what the Černý conjecture says, where it turns up, and what is known about it. ' +
      'The side trips after the puzzle room are extra. Each one follows up a question from the main chapters, and a card <em>Bonus question</em> in those chapters leads to it.</p>' +
      '<p style="color:var(--muted);font-size:0.975rem">The book uses plain words and no formulas. Every section has a folded panel, <em>Show Me The Math</em>, ' +
      'which gives the names, the notation and the references that mathematicians use. It stands beside the section on a wide screen and at its end on a small one. ' +
      'The switch <em>Show Me The Math</em> at the top of the page opens all of them.</p>';
    enhance(view);
    window.scrollTo(0, 0);
  }

  function loadChapter(ch) {
    if (cache[ch.id]) return Promise.resolve(cache[ch.id]);
    return fetch(ch.file).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (html) {
      var holder = document.createElement('template');
      holder.innerHTML = html;
      var head = holder.content.querySelector('.chapter-head');
      var secs = holder.content.querySelectorAll('section.section');
      var parsed = { head: head ? head.outerHTML : '', sections: [], byId: {} };
      for (var i = 0; i < secs.length; i++) {
        parsed.sections.push(secs[i].innerHTML);
        var sid = secs[i].getAttribute('data-id');
        if (sid) parsed.byId[sid] = secs[i].innerHTML;
      }
      cache[ch.id] = parsed;
      return parsed;
    });
  }

  function navLink(sec, dir) {
    if (!sec) {
      return dir < 0 ? '<a href="#contents"><span class="nl">Back to</span>Contents</a>'
        : '<a href="#contents" class="next"><span class="nl">The end of the book</span>Contents</a>';
    }
    return '<a href="#' + sec.route + '"' + (dir > 0 ? ' class="next"' : '') + '><span class="nl">' +
      (dir < 0 ? '← Previous section' : 'Next section →') + '</span>' + sec.num + ' ' + esc(sec.title) + '</a>';
  }

  function showSection(sec) {
    var token = ++loadToken;
    var ch = sec.ch;
    var idx = SECTIONS.indexOf(sec);
    var chLabel = ch.label || 'Chapter ' + ch.num;
    document.title = sec.num + ' ' + sec.title + ' · ' + BOOK_TITLE;
    where.innerHTML = '<a href="#contents">Contents</a> · ' + esc(chLabel) + ', section ' + sec.n + ' of ' + ch.sections.length;

    if (!cache[ch.id]) view.innerHTML = '<p class="loading">Opening section ' + sec.num + '…</p>';
    loadChapter(ch).then(function (parsed) {
      if (token !== loadToken) return;
      var body = parsed.byId[sec.route] != null ? parsed.byId[sec.route] : parsed.sections[sec.n - 1];
      if (body == null) { showContents(); return; }
      var top = sec.n === 1 ? parsed.head
        : '<p class="crumb"><a href="#' + ch.sections[0].id + '">' + esc(chLabel) + ' · ' + esc(ch.title) + '</a></p>';
      /* data-words: "in" where words are typed (Chapter 1 from Section 1.2 on); the figures and puzzles read it */
      view.innerHTML = '<article class="chapter' + (sec.n === 1 ? '' : ' inner') + '" data-chapter="' + ch.id + '" data-section="' + sec.route + '"' +
        (sec.typed ? ' data-words="in"' : '') + '>' + top +
        '<section class="section">' + body + '</section>' +
        '<nav class="chapter-nav" aria-label="Sections">' + navLink(SECTIONS[idx - 1], -1) + navLink(SECTIONS[idx + 1], 1) + '</nav>' +
        '</article>';
      enhance(view);
      remember(sec.route);
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });
    }).catch(function () {
      if (token !== loadToken) return;
      view.innerHTML = '<p class="load-error">Section ' + sec.num + ' could not be loaded. ' +
        'Check your connection and reload the page, or go back to the <a href="#contents">contents</a>.</p>';
    });
  }

  function route() {
    var name = (location.hash || '').replace(/^#/, '');
    var i;
    for (i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i].route === name) { showSection(SECTIONS[i]); return; }
    }
    /* a chapter name opens its first section */
    for (i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i].ch.id === name) { showSection(SECTIONS[i]); return; }
    }
    /* a section that was merged into another, a chapter that was merged or moved,
       or a route of the first prototype that is not a section id today */
    var old = MOVED[name] || MOVED_NAMES[name] || moved(LEGACY[name] || LEGACY_NAMES[name]);
    if (old && old !== name) {
      for (i = 0; i < SECTIONS.length; i++) {
        if (SECTIONS[i].route === old) { location.replace('#' + old); return; }
      }
    }
    showContents();
  }

  window.addEventListener('hashchange', route);
  route();
})();
