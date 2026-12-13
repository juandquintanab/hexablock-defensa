/* app.js: the shell of the defense guide.
   - Six tabs with hash navigation (#demo, #mapa, #casos, #fichas, #escenarios, #simulacro).
     Deep links like #ficha-<id> open their tab and scroll to the element with that id.
   - Data: each tab reads data/<file>.json with fetch. If fetch fails (the page opened
     from disk with a double click), it takes the inline copy that tools/inline-data.py
     writes into index.html (window.HB_INLINE). If neither exists, the tab shows «En preparación».
   - Rendering: a tab script registers its renderer with HB.register('<tab>', fn).
     fn(data, element, HB) runs once, the first time the tab opens, after every JSON loaded,
     so a renderer can read the other tabs' data in HB.data (for cross links).
   The helpers (esc, crumbs, code, stone, capa, store) are shared by every tab. */
(function () {
  'use strict';

  var TABS = [
    { id: 'demo', label: 'Demo', file: 'demo', tone: 'var(--hb-tone-1)', prefixes: ['capas', 'demo-'],
      soon: 'La demo en tres bloques, con qué mostrar, qué pedirle al profesor y el hilo de explicación. Arriba, cómo justificamos la separación por capas.' },
    { id: 'mapa', label: 'Mapa', file: 'mapa', tone: 'var(--hb-tone-4)', prefixes: ['carpeta-', 'mapa-'],
      soon: 'El directorio de los dos repos por capas, con las convenciones de nombres y el modo práctica «¿Dónde está…?».' },
    { id: 'casos', label: 'Casos de uso', file: 'casos-de-uso', tone: 'var(--capa-2)', prefixes: ['caso-'],
      soon: 'Todos los casos de uso de la app y de la API: quién los dispara, qué puertos usan, qué aspectos los envuelven y cómo se prueban.' },
    { id: 'fichas', label: 'Fichas', file: 'fichas', tone: 'var(--hb-sun)', prefixes: ['ficha-'],
      soon: 'Las decisiones del diseño como las preguntaría el profesor, con el código real, la alternativa y el concepto del curso.' },
    { id: 'escenarios', label: 'Escenarios', file: 'escenarios', tone: 'var(--hb-tone-2)', prefixes: ['escenario-'],
      soon: 'Qué pasa si nos piden un quinto juego, otra base de datos, otro protocolo… Qué se crea, qué se edita y qué no se toca.' },
    { id: 'simulacro', label: 'Simulacro', file: 'simulacro', tone: 'var(--hb-tone-3)', prefixes: ['pregunta-'],
      soon: 'El banco de preguntas posibles, con la respuesta corta, la explicación completa y la trampa que hay que evitar.' }
  ];

  var GITHUB = {
    app: 'https://github.com/Hexablock-Suite/hexablock-app',
    api: 'https://github.com/Hexablock-Suite/hexablock-api'
  };

  var CAPAS = {
    1: { cebolla: 'Dominio', martin: 'Entities', carpeta: 'src/domain' },
    2: { cebolla: 'Aplicación', martin: 'Use cases', carpeta: 'src/application' },
    3: { cebolla: 'Infraestructura (adaptadores)', martin: 'Interface adapters', carpeta: 'src/adapters' },
    4: { cebolla: 'Infraestructura', martin: 'Frameworks and drivers', carpeta: 'src/infrastructure' }
  };

  var renderers = {};
  var rendered = {};
  var ready = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function repoKey(repo) { return /api/.test(String(repo)) ? 'api' : 'app'; }

  // GitHub URL of a path. A file gets /blob/main and an optional #L<a>-L<b> anchor; a folder gets /tree/main.
  function ghUrl(repo, path, lines) {
    var p = String(path || '').replace(/^\/+|\/+$/g, '');
    var isFile = /\.[A-Za-z0-9]+$/.test(p.split('/').pop() || '');
    var url = GITHUB[repoKey(repo)] + (p ? (isFile ? '/blob/main/' : '/tree/main/') + p : '');
    if (isFile && lines) url += '#' + (Array.isArray(lines) ? 'L' + lines[0] + (lines[1] && lines[1] !== lines[0] ? '-L' + lines[1] : '') : String(lines).replace(/^#/, ''));
    return url;
  }

  // Breadcrumbs: hexablock-app › src › application › aspects › logging-aspect.ts, each part a link to GitHub.
  function crumbs(repo, path, lines) {
    var key = repoKey(repo);
    var parts = String(path || '').replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    var html = '<nav class="crumbs" aria-label="Ruta en GitHub"><a href="' + esc(GITHUB[key]) + '" target="_blank" rel="noopener">hexablock-' + key + '</a>';
    parts.forEach(function (part, i) {
      var sub = parts.slice(0, i + 1).join('/');
      var last = i === parts.length - 1;
      html += '<span class="sep" aria-hidden="true">›</span><a href="' + esc(ghUrl(key, sub, last ? lines : null)) + '" target="_blank" rel="noopener">' + esc(part) + '</a>';
    });
    if (lines && Array.isArray(lines)) html += '<span class="lines">L' + esc(lines[0]) + (lines[1] && lines[1] !== lines[0] ? '–' + esc(lines[1]) : '') + '</span>';
    return html + '</nav>';
  }

  // A code fragment. lines: [{ n: 12, c: "code" }, { n: null, c: "…" }]; keys: the line numbers to mark.
  function code(lines, keys) {
    var marked = {};
    (keys || []).forEach(function (k) { marked[typeof k === 'object' ? k.n : k] = true; });
    return '<pre class="code"><code>' + (lines || []).map(function (l) {
      var gap = l.n == null;
      return '<span class="ln' + (gap ? ' is-gap' : '') + (!gap && marked[l.n] ? ' is-key' : '') + '"><i>' + (gap ? '' : esc(l.n)) + '</i>' + esc(l.c) + '</span>';
    }).join('') + '</code></pre>';
  }

  // A hex stone like the app's HexStone: a flat-topped hexagon in its tone, a light inner face and a shade below.
  function stone(tone, wash, label) {
    var hex = function (cx, cy, r) {
      var pts = [];
      for (var i = 0; i < 6; i++) { var a = Math.PI / 3 * i; pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)); }
      return pts.join(' ');
    };
    return '<svg class="stone" viewBox="0 0 100 96" style="--stone-tone:' + esc(tone || 'var(--hb-tone-1)') + ';--stone-wash:' + esc(wash || 'var(--hb-cloud)') + '"' +
      (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + '>' +
      '<polygon class="s-shade" points="' + hex(50, 52, 48) + '"/>' +
      '<polygon class="s-tone" points="' + hex(50, 44, 48) + '"/>' +
      '<polygon class="s-wash" points="' + hex(50, 40, 26) + '"/></svg>';
  }

  // The names of a layer: the onion of the course, Martin's name and the folder.
  function capa(n) { return CAPAS[n] || null; }
  function chipCapa(n) {
    var c = CAPAS[n];
    return c ? '<span class="chip chip-capa capa-' + n + '">' + esc('Capa ' + n + ' · ' + c.cebolla) + '</span>' : '';
  }

  // localStorage, wrapped so a private window or a blocked storage never breaks the page.
  var store = {
    get: function (k, fallback) {
      try { var v = window.localStorage.getItem('hb-defensa.' + k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (k, v) {
      try { window.localStorage.setItem('hb-defensa.' + k, JSON.stringify(v)); } catch (e) { /* storage off: the page goes on */ }
    }
  };

  var HB = window.HB = {
    tabs: TABS,
    data: {},
    register: function (tab, fn) {
      renderers[tab] = fn;
      if (ready && current() === tab && !rendered[tab]) show(tab, location.hash.slice(1));
    },
    go: function (target) { location.hash = target; },
    esc: esc, ghUrl: ghUrl, crumbs: crumbs, code: code, stone: stone, capa: capa, chipCapa: chipCapa, store: store
  };

  function load(file) {
    var inline = (window.HB_INLINE || {})[file];
    if (!window.fetch || location.protocol === 'file:') return Promise.resolve(inline);
    return fetch('data/' + file + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return inline; });
  }

  function tabFor(target) {
    if (!target) return null;
    for (var i = 0; i < TABS.length; i++) {
      var t = TABS[i];
      if (target === t.id) return t.id;
      for (var j = 0; j < t.prefixes.length; j++) if (target.indexOf(t.prefixes[j]) === 0) return t.id;
    }
    return null;
  }

  var currentTab = null;
  function current() { return currentTab; }

  function isEmpty(d) {
    if (d == null) return true;
    if (Array.isArray(d)) return d.length === 0;
    if (typeof d === 'object') return Object.keys(d).length === 0;
    return false;
  }

  function emptyState(t) {
    return '<div class="sign empty">' + stone(t.tone, 'var(--hb-cloud)') +
      '<h3>En preparación</h3><p>' + esc(t.soon) + '</p></div>';
  }

  function renderTab(t) {
    var el = document.getElementById('panel-' + t.id);
    var body = el.querySelector('.panel__body');
    var data = HB.data[t.file];
    if (isEmpty(data) || !renderers[t.id]) { body.innerHTML = emptyState(t); return; }
    try {
      renderers[t.id](data, body, HB);
      rendered[t.id] = true;
    } catch (e) {
      body.innerHTML = emptyState(t);
      if (window.console) console.error('Tab ' + t.id + ' failed to render', e);
    }
  }

  function show(id, target) {
    currentTab = id;
    TABS.forEach(function (t) {
      var on = t.id === id;
      var tab = document.getElementById('tab-' + t.id);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      document.getElementById('panel-' + t.id).hidden = !on;
    });
    var t = TABS.filter(function (x) { return x.id === id; })[0];
    if (!rendered[id]) renderTab(t);
    var active = document.getElementById('tab-' + id);
    function center() { active.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    center();
    // The web font widens the tabs after the first paint: center the active one again.
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(function () { if (currentTab === id && !target) center(); });
    var el = target && target !== id ? document.getElementById(target) : null;
    if (el) {
      el.scrollIntoView({ block: 'start' });
      if (el.matches('details')) el.open = true;
    } else {
      window.scrollTo(0, 0);
    }
  }

  function route() {
    var target = decodeURIComponent(location.hash.slice(1));
    var id = tabFor(target) || store.get('tab', 'demo');
    if (!tabFor(id)) id = 'demo';
    store.set('tab', id);
    show(id, target);
  }

  function wireTabs() {
    var list = document.querySelectorAll('.tab');
    list.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        var id = btn.id.replace('tab-', '');
        if (location.hash.slice(1) === id) route(); else location.hash = id;
      });
      btn.addEventListener('keydown', function (ev) {
        var next = null;
        if (ev.key === 'ArrowRight') next = list[(i + 1) % list.length];
        else if (ev.key === 'ArrowLeft') next = list[(i - 1 + list.length) % list.length];
        else if (ev.key === 'Home') next = list[0];
        else if (ev.key === 'End') next = list[list.length - 1];
        if (next) { ev.preventDefault(); next.focus(); next.click(); }
      });
    });
  }

  function start() {
    wireTabs();
    // A first paint with the empty states, so the page never stays blank while the data loads.
    var target = decodeURIComponent(location.hash.slice(1));
    var first = tabFor(target) || store.get('tab', 'demo');
    TABS.forEach(function (t) { document.getElementById('panel-' + t.id).hidden = t.id !== first; });
    Promise.all(TABS.map(function (t) {
      return load(t.file).then(function (d) { HB.data[t.file] = d; });
    })).then(function () {
      ready = true;
      window.addEventListener('hashchange', route);
      route();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
