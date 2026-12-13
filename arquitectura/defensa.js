/* defensa.js: a Spanish layer over the class explorer of the team site.
   It never edits the page's code: it hooks to its DOM.
   - Spanish labels on the main controls (visible text only; ids and attributes stay).
   - A strip above the tool bar with «← Guía de defensa» and the «Completa · Defensa» switch.
   - In «Defensa», the boxes that have a ficha take their layer color and a hex seal, and the others
     dim. The side panel of a chosen class starts with its fichas, and the panel of a scenario of
     the page starts with its explanation in Spanish.
     In «Completa», the page stays exactly as the team site's.
   - The guide has scenarios of its own (#app~defensa-<id>), which the page does not know. This file
     keeps them from the page, lights their classes and explains them in a panel of its own.
   - «?modo=defensa» in the address opens the Defensa mode for that visit.
   - It reads ../data/fichas.json and ../data/escenarios.json. If they fail, the page works as before.
   Every class and id it adds starts with def-. */
(function () {
  'use strict';

  var MODE_KEY = 'hb-defensa.explorador.modo';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // The hash of a scenario of the guide: #app~defensa-aspecto. The page does not know these ids and
  // drops them from the address when it loads, so read the address before that.
  var OWN = /^#(app|api)~defensa-[a-z0-9-]+$/;
  // The page can strip the hash before this file runs, so the link of the guide repeats it in the
  // query (?escenario=app~defensa-aspecto), which the page keeps.
  var ASKED = /([?&])escenario=((?:app|api)~defensa-[a-z0-9-]+)(&|$)/;
  var arrival = (function () {
    if (OWN.test(location.hash)) return location.hash;
    var asked = ASKED.exec(location.search);
    if (asked) return '#' + asked[2];
    var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    var at = nav ? nav.name.indexOf('#') : -1;
    var hash = at === -1 ? '' : nav.name.slice(at);
    return OWN.test(hash) && location.hash === hash.replace(/~.*$/, '') ? hash : '';
  })();

  var state = {
    own: null,         // the scenario of the guide on screen
    ownSeen: false,    // the page reached the repository of that scenario
    ownSmall: false,   // its panel is folded
    pending: arrival,  // the hash of a scenario that waits for the data
    mode: 'completa',
    fichas: [],        // data/fichas.json, as loaded
    escenarios: [],    // data/escenarios.json, as loaded
    conFicha: { app: {}, api: {} }  // class id -> [ficha ids], per repository
  };

  // ------------------------------------------------------------ storage --
  function readMode() {
    try { var v = window.localStorage.getItem(MODE_KEY); return v === 'defensa' ? 'defensa' : 'completa'; } catch (e) { return 'completa'; }
  }
  function saveMode(v) {
    try { window.localStorage.setItem(MODE_KEY, v); } catch (e) { /* storage off: the switch still works */ }
  }

  // ------------------------------------------------------------- labels --
  // Replace a visible text node whose trimmed text is `from`, keeping its spaces and its siblings (icons).
  function retext(el, from, to) {
    if (!el) return;
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim() === from) {
        n.nodeValue = n.nodeValue.replace(from, to);
        return;
      }
    }
  }

  function translate() {
    retext($('.bar h1'), 'Class diagram', 'Diagrama de clases');
    var q = $('#q');
    if (q && q.getAttribute('placeholder') === 'Find a class') q.setAttribute('placeholder', 'Buscar una clase');
    retext($('#go .long'), 'Go to the class', 'Ir a la clase');
    retext($('#sc option[value=""]'), 'No scenario', 'Sin escenario');
    retext($('#hl-btn .long'), 'Highlight', 'Resaltar');
    retext($('#ln-btn .long'), 'Lines', 'Líneas');
    retext($('#fit'), 'Fit', 'Ajustar');
    retext($('#legend summary'), 'Legend', 'Leyenda');
    retext($('#dens [data-d="compact"]'), 'Compact', 'Compacta');
    retext($('#dens [data-d="full"]'), 'Full', 'Completa');
    var hint = $('#hint');
    if (hint && /^Find a class above/.test(hint.textContent)) {
      var touch = / tap /.test(hint.textContent);
      hint.textContent = 'Busca una clase arriba o ' + (touch ? 'toca' : 'haz clic en') + ' una carpeta para acercarte. Arrastra para moverte y ' + (touch ? 'pellizca' : 'usa la rueda') + ' para el zoom.';
    }
    var tabs = { st: ['Stereotype', 'Estereotipo'], v: ['View', 'Vista'], l: ['Layer', 'Capa'], p: ['Pattern', 'Patrón'], uc: ['Use case', 'Caso de uso'] };
    Object.keys(tabs).forEach(function (k) { retext($('#hl-menu [data-tab="' + k + '"]'), tabs[k][0], tabs[k][1]); });
    var kinds = { s: ['Structure', 'Estructura'], a: ['Attributes', 'Atributos'], o: ['Other uses of the chosen class', 'Otros usos de la clase elegida'] };
    Object.keys(kinds).forEach(function (k) {
      var input = $('#ln-menu input[data-k="' + k + '"]');
      if (input) retext(input.parentNode, kinds[k][0], kinds[k][1]);
    });
  }

  // ------------------------------------------------------------ strip --
  function buildStrip() {
    if ($('#def-strip')) return;
    var strip = document.createElement('div');
    strip.id = 'def-strip';
    strip.className = 'def-strip';
    strip.innerHTML =
      '<a class="def-back" href="../index.html">← Guía de defensa</a>' +
      '<div class="def-mode" role="group" aria-label="Modo del explorador">' +
        '<button type="button" class="def-mode__opt" data-def-mode="completa" aria-pressed="true">Completa</button>' +
        '<span class="def-mode__dot" aria-hidden="true">·</span>' +
        '<button type="button" class="def-mode__opt" data-def-mode="defensa" aria-pressed="false">Defensa</button>' +
      '</div>' +
      '<p class="def-note" id="def-note" aria-live="polite"></p>';
    var app = $('#app');
    var bar = $('#app > header.bar');
    if (app && bar) app.insertBefore(strip, bar); else document.body.insertBefore(strip, document.body.firstChild);
    $$('.def-mode__opt', strip).forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-def-mode')); });
    });
  }

  function setMode(mode, keep) {
    state.mode = mode === 'defensa' ? 'defensa' : 'completa';
    if (keep !== false) saveMode(state.mode);
    $$('.def-mode__opt').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-def-mode') === state.mode ? 'true' : 'false');
    });
    document.documentElement.classList.toggle('def-defensa', state.mode === 'defensa');
    paint();
    paintPanel();
  }

  // ------------------------------------------------------------ fichas --
  function repoOf(value, fallback) {
    var s = String(value || fallback || '');
    return /api/.test(s) ? 'api' : 'app';
  }

  // A ficha lists its classes as model ids ("GameEngine") or with the repository ("app-GameEngine").
  function indexFichas(list) {
    var map = { app: {}, api: {} };
    (Array.isArray(list) ? list : []).forEach(function (f) {
      (f.clases || []).forEach(function (c) {
        var m = /^(app|api)-(.+)$/.exec(String(c));
        var repo = m ? m[1] : repoOf(f.repo);
        var id = m ? m[2] : String(c);
        (map[repo][id] = map[repo][id] || []).push(f.id);
      });
    });
    return map;
  }

  function currentRepo() { return document.documentElement.dataset.repo === 'api' ? 'api' : 'app'; }

  // Mark the boxes. In «Completa» every def- class goes away, so the page looks as the team site's.
  function paint() {
    var cv = $('#cv');
    if (!cv) return;
    var ids = state.conFicha[currentRepo()] || {};
    var any = Object.keys(ids).length > 0;
    var on = state.mode === 'defensa' && any && !state.own;
    cv.classList.toggle('def-on', on);
    $$('#boxes .box[data-id]').forEach(function (g) {
      var has = on && Object.prototype.hasOwnProperty.call(ids, g.getAttribute('data-id'));
      g.classList.toggle('def-ficha', has);
      g.classList.toggle('def-dim', on && !has);
      seal(g, has);
    });
    var note = $('#def-note');
    if (note) {
      note.textContent = state.mode !== 'defensa' ? ''
        : any ? Object.keys(ids).length + ' clases con ficha en este repo'
        : 'Todavía no hay fichas para resaltar';
    }
  }

  // A small hexagon on the top left corner of a box that has a ficha.
  function seal(g, wanted) {
    var old = g.querySelector('.def-seal');
    if (!wanted) { if (old) old.parentNode.removeChild(old); return; }
    if (old) return;
    var hex = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    hex.setAttribute('class', 'def-seal');
    hex.setAttribute('points', '9,0 4.5,7.8 -4.5,7.8 -9,0 -4.5,-7.8 4.5,-7.8');
    hex.setAttribute('aria-hidden', 'true');
    g.appendChild(hex);
  }

  // ------------------------------------------------------------- panel --
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // The file of the chosen class, taken from the panel's own link to GitHub.
  function chosenFile() {
    var a = $('#p-body a.src');
    var m = a && /\/blob\/[^/]+\/([^#?]+)/.exec(a.getAttribute('href') || '');
    return m ? m[1] : '';
  }

  function partOf(ficha, repo, file) {
    var parts = ficha.fragmentos || [];
    return parts.filter(function (p) { return p.repo === repo && p.ruta === file; })[0] || null;
  }

  function codeHtml(part) {
    var keys = part.clave || [];
    return '<pre class="def-code"><code>' + part.codigo.map(function (l) {
      var key = l.n != null && keys.indexOf(l.n) !== -1;
      return '<span class="def-ln' + (key ? ' def-key' : '') + '"><i>' + (l.n == null ? '' : esc(l.n)) + '</i>' + esc(l.c) + '</span>';
    }).join('') + '</code></pre>';
  }

  function fichaHtml(ficha, repo, file, open) {
    var part = partOf(ficha, repo, file) || (ficha.fragmentos || [])[0];
    return '<details class="def-ficha-card"' + (open ? ' open' : '') + '>' +
      '<summary>' + esc(ficha.titulo) + '</summary>' +
      (part ? '<p class="def-path">' + esc(part.ruta) + '</p>' + codeHtml(part) : '') +
      '<p class="def-why">' + esc(ficha.por_que) + '</p>' +
      '<a class="def-open" href="../index.html#ficha-' + esc(ficha.id) + '">Abrir la ficha completa</a>' +
      '</details>';
  }

  // The fichas of the chosen class go first in the panel. A ficha that shows the file of the class leads.
  // The page rewrites #p-body on every choice, so this runs again after each one and does nothing
  // when its section is already there.
  function paintPanel() {
    var body = $('#p-body');
    if (!body) return;
    paintScenarioText(body);
    var chosen = state.mode === 'defensa' ? $('#boxes .box.sel[data-id]') : null;
    var repo = currentRepo();
    var ids = chosen ? (state.conFicha[repo] || {})[chosen.getAttribute('data-id')] : null;
    var key = ids ? repo + '-' + chosen.getAttribute('data-id') : '';
    var old = $('.def-panel:not(.def-scen)', body);
    if (old && old.getAttribute('data-def-key') === key) return;
    if (old) body.removeChild(old);
    if (!ids) return;
    var file = chosenFile();
    var list = state.fichas.filter(function (f) { return ids.indexOf(f.id) !== -1; });
    var rank = function (f) { return (partOf(f, repo, file) ? 0 : 2) + (f.tipo === 'funcion' ? 1 : 0); };
    list.sort(function (a, b) { return rank(a) - rank(b) || a.orden - b.orden; });
    if (!list.length) return;
    var section = document.createElement('section');
    section.className = 'def-panel';
    section.setAttribute('data-def-key', key);
    section.setAttribute('lang', 'es');
    section.setAttribute('aria-label', 'Para la defensa');
    section.innerHTML = '<p class="def-panel__label">Para la defensa · ' + (list.length === 1 ? '1 ficha' : list.length + ' fichas') + '</p>' +
      list.map(function (f, i) { return fichaHtml(f, repo, file, i === 0); }).join('');
    body.insertBefore(section, body.firstChild);
  }

  // ------------------------------------------------- scenarios in Spanish --
  // `name` inside a text becomes code.
  function rich(v) { return esc(v).replace(/`([^`]+)`/g, '<code>$1</code>'); }

  function listHtml(items) {
    return '<ul>' + items.map(function (x) { return '<li>' + rich(x) + '</li>'; }).join('') + '</ul>';
  }

  function summaryHtml(s) {
    return '<p><b>Qué se pide.</b> ' + rich(s.pide) + '</p>' +
      '<p><b>Qué demuestra.</b> ' + rich(s.principio) + '</p>' +
      '<p><b>Respuesta corta.</b> ' + rich(s.respuesta) + '</p>' +
      '<p><b>Qué pruebas cambian.</b></p>' + listHtml(s.pruebas);
  }

  function openLink(s) {
    return '<a class="def-open" href="../index.html#escenario-' + esc(s.id) + '">Abrir el escenario completo</a>';
  }

  // The explanation at the top of the panel of a scenario of the page, in «Defensa».
  function paintScenarioText(body) {
    var id = document.documentElement.dataset.scenario;
    var st = $('#p-st');
    var shown = state.mode === 'defensa' && id && st && st.textContent.trim() === 'Scenario';
    var hash = currentRepo() + '~' + id;
    var s = shown ? state.escenarios.filter(function (x) { return x.boton.hash === hash; })[0] : null;
    var old = $('.def-scen', body);
    if (old && s && old.getAttribute('data-def-key') === hash) return;
    if (old) body.removeChild(old);
    if (!s) return;
    var section = document.createElement('section');
    section.className = 'def-panel def-scen';
    section.setAttribute('data-def-key', hash);
    section.setAttribute('lang', 'es');
    section.setAttribute('aria-label', 'Para la defensa');
    section.innerHTML = '<p class="def-panel__label">Para la defensa</p>' + summaryHtml(s) + openLink(s);
    body.insertBefore(section, body.firstChild);
  }

  // ---------------------------------------------- scenarios of the guide --
  function findOwn(hash) {
    return state.escenarios.filter(function (s) { return '#' + s.boton.hash === hash; })[0] || null;
  }

  function showPending() {
    if (!state.pending || !state.escenarios.length) return;
    var s = findOwn(state.pending);
    state.pending = '';
    if (!s) return;
    closeOwn();
    state.own = s;
    state.ownSeen = false;
    state.ownSmall = false;
    paint();
    paintOwn();
  }

  function closeOwn() {
    var panel = $('#def-own');
    if (panel) panel.parentNode.removeChild(panel);
    makeRoom(false);
    if (!state.own) return;
    state.own = null;
    // A reload must not bring the closed scenario back.
    if (ASKED.test(location.search)) {
      var query = location.search.replace(ASKED, '$1').replace(/[?&]$/, '');
      try { history.replaceState(null, '', location.pathname + query + location.hash); } catch (e) { /* the address stays */ }
    }
    var app = $('#app');
    var side = $('#panel');
    if (app && side && side.hidden) app.classList.remove('has-sheet');
    paint();
    paintOwn();
  }

  // The page fits its diagram beside its own panel only. While the panel of the guide shows on a wide
  // screen, the stage gives it that width, so no class hides behind it.
  function makeRoom(wanted) {
    var stage = $('#stage');
    if (stage) stage.classList.toggle('def-room', wanted);
  }
  function refit() {
    var fit = $('#fit');
    if (fit) fit.click();
  }

  function buildOwn(s) {
    var panel = document.createElement('aside');
    panel.id = 'def-own';
    panel.className = 'def-own';
    panel.setAttribute('lang', 'es');
    panel.setAttribute('aria-labelledby', 'def-own-name');
    var n = s.clases.length;
    panel.innerHTML =
      '<div class="def-own__head"><div>' +
        '<p class="def-panel__label">Escenario para la defensa · ' + (s.repo === 'api' ? 'API' : 'App') + '</p>' +
        '<h2 id="def-own-name">' + rich(s.titulo) + '</h2>' +
      '</div>' +
      '<button type="button" class="def-own__btn" data-def-fold aria-expanded="true">Ver el diagrama</button>' +
      '<button type="button" class="def-own__btn" data-def-close aria-label="Cerrar el escenario">✕</button></div>' +
      '<div class="def-own__body">' +
        '<p class="def-panel__label">' + (n === 1 ? '1 clase resaltada' : n + ' clases resaltadas') + ' · toca una para ir a ella</p>' +
        '<div class="def-own__classes">' + s.clases.map(function (c) {
          return '<a href="#' + s.repo + '-' + esc(c) + '">' + esc(c) + '</a>';
        }).join('') + '</div>' +
        summaryHtml(s) +
        (s.crea.length ? '<p><b>Qué se crea.</b></p>' + listHtml(s.crea.map(function (x) { return '`' + x.nombre + '`: ' + x.nota; })) : '') +
        '<p><b>Qué se edita.</b></p>' + listHtml(s.edita.map(function (x) { return '`' + x.ruta + '`: ' + x.cambio; })) +
        openLink(s) +
      '</div>';
    // The panel sits on the stage: keep its touches and its wheel away from the pan and zoom of the page.
    ['pointerdown', 'wheel', 'touchstart', 'touchmove', 'dblclick', 'keydown'].forEach(function (type) {
      panel.addEventListener(type, function (ev) { ev.stopPropagation(); }, { passive: true });
    });
    panel.addEventListener('click', function (ev) {
      ev.stopPropagation();
      // A class is about to be chosen: the page measures its stage without the room of this panel.
      if (ev.target.closest('.def-own__classes a')) { makeRoom(false); return; }
      if (ev.target.closest('[data-def-close]')) { closeOwn(); refit(); return; }
      if (ev.target.closest('[data-def-fold]')) { state.ownSmall = !state.ownSmall; paintOwn(); }
    });
    return panel;
  }

  // Lights the classes of the scenario of the guide and keeps its panel up to date. It leaves when the
  // reader changes of repository or picks a scenario of the page, and it steps aside for a chosen class.
  function paintOwn() {
    var cv = $('#cv');
    var s = state.own;
    if (cv) cv.classList.toggle('def-sc', !!s);
    $$('#boxes .box[data-id]').forEach(function (g) {
      var hit = !!s && s.clases.indexOf(g.getAttribute('data-id')) !== -1;
      g.classList.toggle('def-hit', hit);
      g.classList.toggle('def-miss', !!s && !hit);
    });
    if (!s) return;
    var root = document.documentElement.dataset;
    if (!root.ready) return;
    var here = root.repo === s.repo && !root.scenario;
    if (here) state.ownSeen = true;
    else if (state.ownSeen) { closeOwn(); return; }
    else return;
    var stage = $('#stage');
    if (!stage) return;
    var panel = $('#def-own');
    var fresh = !panel;
    if (fresh) { panel = buildOwn(s); stage.appendChild(panel); }
    var chosen = !!$('#boxes .box.sel[data-id]');
    makeRoom(!chosen);
    if (fresh && !chosen) refit();
    panel.hidden = chosen;
    panel.classList.toggle('def-small', state.ownSmall);
    var fold = $('[data-def-fold]', panel);
    fold.textContent = state.ownSmall ? 'Ver la explicación' : 'Ver el diagrama';
    fold.setAttribute('aria-expanded', String(!state.ownSmall));
    var app = $('#app');
    if (app && !chosen) app.classList.add('has-sheet');
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || setTimeout)(function () { queued = false; translate(); paint(); paintPanel(); paintOwn(); });
  }

  // The page redraws the boxes when the repository, the scenario or the density changes,
  // and rewrites the scenario selector when a repository loads: watch both and apply again.
  function watch() {
    var boxes = $('#boxes');
    if (boxes) new MutationObserver(schedule).observe(boxes, { childList: true });
    var hintBox = $('#hint');
    if (hintBox) new MutationObserver(translate).observe(hintBox, { childList: true });
    // A choice of the page shows or hides its own panel: the panel of the guide follows.
    var side = $('#panel');
    if (side) new MutationObserver(schedule).observe(side, { attributes: true, attributeFilter: ['hidden'] });
    var sc = $('#sc');
    if (sc) new MutationObserver(schedule).observe(sc, { childList: true });
    var body = $('#p-body');
    if (body) new MutationObserver(schedule).observe(body, { childList: true });
    new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['data-repo', 'data-ready', 'data-scenario'] });
  }

  function loadJson(url) {
    if (!window.fetch) return Promise.resolve(null);
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function listOf(d, key) { return Array.isArray(d) ? d : d && Array.isArray(d[key]) ? d[key] : []; }

  // Before the page's own listener: a hash of the guide becomes the plain hash of its repository.
  window.addEventListener('hashchange', function (ev) {
    var m = OWN.exec(location.hash);
    if (!m) return;
    ev.stopImmediatePropagation();
    state.pending = location.hash;
    location.hash = '#' + m[1];
    showPending();
  }, true);

  function start() {
    buildStrip();
    translate();
    if (/[?&]modo=defensa(&|$)/.test(location.search)) setMode('defensa', false);
    else setMode(readMode());
    watch();
    Promise.all([loadJson('../data/fichas.json'), loadJson('../data/escenarios.json')]).then(function (r) {
      state.fichas = listOf(r[0], 'fichas');
      state.escenarios = listOf(r[1], 'escenarios');
      state.conFicha = indexFichas(state.fichas);
      paint();
      paintPanel();
      showPending();
    });
  }

  window.HBDefensaExplorador = { state: state, paint: paint, paintPanel: paintPanel, setMode: setMode };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
