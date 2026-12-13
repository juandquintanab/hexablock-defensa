/* tab-mapa.js: the «Mapa» tab (data/mapa.json). From top to bottom: the layers answer of the
   demo tab (HB.capasPiece), the folders of each repo as tiles in bands by layer, the practice
   mode «¿Dónde está…?» and the naming conventions.
   Deep links: #mapa-capas, #mapa-carpetas, #mapa-nombres and #carpeta-<repo>-<path>. */
(function () {
  'use strict';

  var HB = window.HB;
  var REPOS = { app: 'App', api: 'API' };

  HB.register('mapa', function (data, el) {
    var esc = HB.esc;
    var byId = {};
    data.carpetas.forEach(function (c) { byId[c.id] = c; });
    var franjas = {};
    data.franjas.forEach(function (f) { franjas[f.id] = f.nombre; });
    var fichas = {};
    var list = HB.data.fichas || [];
    (Array.isArray(list) ? list : list.fichas || []).forEach(function (f) { fichas[f.id] = f; });

    var repo = HB.store.get('mapa-repo', 'app') === 'api' ? 'api' : 'app';
    var selected = null;
    var quiz = null; // { order, i, right, answered }

    function layerName(c) {
      return c.capa ? 'Capa ' + c.capa + ' · ' + data.capas[c.capa].cebolla : 'Fuera de las capas';
    }

    function fichaLink(id, label) {
      var f = fichas[id];
      return f ? '<a class="mapa__ficha" href="#ficha-' + esc(id) + '">' + esc(label || 'Ficha ' + f.numero + ': ' + f.titulo) + '</a>' : '';
    }

    function children(c) {
      return data.carpetas.filter(function (x) { return x.padre === c.id; });
    }

    // A root shows its whole path; a folder inside another one, only what it adds.
    function label(c) {
      var p = c.padre && byId[c.padre];
      return (p ? c.ruta.slice(p.ruta.length + 1) : c.ruta) + '/';
    }

    function node(c) {
      var kids = children(c);
      return '<li><button type="button" class="mapa__folder capa-' + c.capa + '" id="' + esc(c.id) + '" aria-pressed="false">' +
        '<span class="mapa__hex" aria-hidden="true"></span>' + esc(label(c)) + '</button>' +
        (kids.length ? '<ul class="mapa__tree">' + kids.map(node).join('') + '</ul>' : '') + '</li>';
    }

    function band(r, n) {
      var roots = data.carpetas.filter(function (c) { return c.repo === r && c.capa === n && !c.padre; });
      if (!roots.length) return '';
      var head = n
        ? '<header>' + HB.chipCapa(n) + '<span class="mapa__martin">' + esc(data.capas[n].martin) + '</span><p>' + esc(data.capas[n].regla) + '</p></header>'
        : '<header><span class="chip">Fuera de las capas</span><p>Pruebas y documentos: miran el código desde afuera.</p></header>';
      return '<section class="mapa__band capa-' + n + '">' + head +
        '<ul class="mapa__roots">' + roots.map(node).join('') + '</ul></section>';
    }

    function repoMap(r) {
      return '<div class="mapa__repo" data-repo="' + r + '"><p class="mapa__name">hexablock-' + r + '</p>' +
        [4, 3, 2, 1].map(function (n) { return band(r, n); }).join('<p class="mapa__arrow" aria-hidden="true">↓</p>') +
        band(r, 0) + '</div>';
    }

    function detail(c) {
      var names = c.capa
        ? '<dl class="mapa__names"><dt>Martin</dt><dd>' + esc(data.capas[c.capa].martin) + '</dd>' +
          '<dt>Cebolla del profesor</dt><dd>' + esc(data.capas[c.capa].cebolla) + '</dd>' +
          '<dt>Hexagonal de 6 franjas</dt><dd>' + esc(franjas[c.franja]) + '</dd></dl>'
        : '<p>No es una capa: ' + (/^docs/.test(c.ruta) ? 'es documentación.' : 'son pruebas o sus ayudantes.') + '</p>';
      var parent = c.padre && byId[c.padre];
      var kids = children(c);
      var go = function (x) { return '<a class="chip" href="#' + esc(x.id) + '">' + esc(x.ruta) + '/</a>'; };
      return '<div class="mapa__top"><span class="chip' + (c.capa ? ' chip-capa capa-' + c.capa : '') + '">' + esc(layerName(c)) + '</span>' +
        '<button type="button" class="btn-pill" data-close>Cerrar</button></div>' +
        HB.crumbs(c.repo, c.ruta) +
        '<p class="mapa__summary">' + esc(c.resumen) + ' <small>' + c.total + ' archivos</small></p>' +
        names +
        '<h4>Qué contiene</h4><p>' + esc(c.contiene) + '</p>' +
        '<h4>Qué no puede contener</h4><p class="mapa__no">' + esc(c.no) + '</p>' +
        (c.capa ? '<p class="mapa__rule">' + esc(data.capas[c.capa].regla) + '</p>' : '') +
        '<h4>Archivos clave</h4><ul class="mapa__files">' + c.archivos.map(function (a) {
          return '<li>' + HB.crumbs(c.repo, a.ruta) + '<p>' + esc(a.que) + '</p>' + (a.ficha ? fichaLink(a.ficha) : '') + '</li>';
        }).join('') + '</ul>' +
        (parent || kids.length ? '<p class="chips">' + (parent ? '<span>Está en</span>' + go(parent) : '') +
          (kids.length ? '<span>Dentro tiene</span>' + kids.map(go).join('') : '') + '</p>' : '');
    }

    var capas = HB.data.demo && HB.data.demo.capas && HB.capasPiece ? HB.capasPiece(HB.data.demo, 'mapa-capas-pieza') : '';

    el.innerHTML =
      (capas ? '<details class="card mapa__capas" id="mapa-capas"><summary><span class="ribbon">Seguro la preguntan</span>' +
        '<b>Cómo justificamos la separación por capas</b></summary>' +
        '<p><a href="#capas">Verla en la pestaña Demo</a></p>' + capas + '</details>' : '') +
      '<div class="card mapa__how">' + data.intro.como.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') +
        '<p>' + esc(data.intro.tres_nombres) + '</p><p><small>' + esc(data.intro.franja_nota) + '</small></p></div>' +
      '<div class="tools" id="mapa-carpetas">' +
        Object.keys(REPOS).map(function (r) { return '<button type="button" class="btn-pill" data-repo-btn="' + r + '">' + REPOS[r] + '</button>'; }).join('') +
        '<button type="button" class="btn-sun" data-practice>¿Dónde está…?</button>' +
        '<a class="btn-pill" href="#mapa-nombres">Convenciones de nombres</a></div>' +
      '<div class="mapa__stage">' +
        '<div class="mapa__layout">' + repoMap('app') + repoMap('api') +
          '<aside class="card mapa__detail" hidden aria-live="polite"></aside></div>' +
        '<div class="sign sign--sun mapa__quiz" hidden aria-live="polite"></div>' +
      '</div>' +
      '<section class="mapa__conv" id="mapa-nombres"><h2>Por qué cada cosa se llama así</h2><div class="grid">' +
        data.convenciones.map(function (c) {
          return '<article class="card"><h3>' + esc(c.regla) + '</h3><p>' + esc(c.porque) + '</p>' +
            c.ejemplos.map(function (e) { return HB.crumbs(e.repo, e.ruta); }).join('') + '</article>';
        }).join('') + '</div></section>';

    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };
    var box = $('.mapa__detail');
    var panel = $('.mapa__quiz');

    function setRepo(r) {
      repo = r;
      HB.store.set('mapa-repo', r);
      $$('.mapa__repo').forEach(function (m) { m.hidden = m.dataset.repo !== r; });
      $$('[data-repo-btn]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.repoBtn === r ? 'true' : 'false'); });
    }

    function clearMarks() {
      $$('.mapa__folder').forEach(function (b) {
        b.classList.remove('is-right', 'is-wrong');
        b.setAttribute('aria-pressed', 'false');
      });
    }

    function open(id, scroll) {
      var c = byId[id];
      clearMarks();
      selected = c ? id : null;
      box.hidden = !c;
      $('.mapa__layout').classList.toggle('is-open', !!c);
      if (!c) return;
      setRepo(c.repo);
      var tile = document.getElementById(id);
      tile.setAttribute('aria-pressed', 'true');
      box.innerHTML = detail(c);
      box.scrollTop = 0;
      // On a wide screen the detail sits beside the map; on a phone, right under the tapped band.
      if (window.matchMedia && window.matchMedia('(min-width: 900px)').matches) $('.mapa__layout').appendChild(box);
      else tile.closest('.mapa__band').appendChild(box);
      if (scroll) box.scrollIntoView({ block: 'nearest' });
    }

    // ------------------------------------------------------ practice
    function ask() {
      var q = data.practica[quiz.order[quiz.i]];
      quiz.answered = false;
      clearMarks();
      setRepo(q.repo);
      panel.innerHTML = '<p class="mapa__count">Pregunta ' + (quiz.i + 1) + ' de ' + quiz.order.length + ' · ' + quiz.right + ' aciertos · ' + REPOS[q.repo] + '</p>' +
        '<p class="mapa__q">¿Dónde está… ' + esc(q.pregunta.charAt(0).toLowerCase() + q.pregunta.slice(1)) + '?</p>' +
        '<p><small>Toca la carpeta donde vive el archivo: la más específica.</small></p>' +
        '<p class="tools"><button type="button" class="btn-pill" data-reveal>No sé</button>' +
        '<button type="button" class="btn-pill" data-stop>Salir</button></p>';
    }

    function isAbove(a, b) { return byId[b].ruta.indexOf(byId[a].ruta + '/') === 0 && byId[a].repo === byId[b].repo; }

    function answer(id) {
      var q = data.practica[quiz.order[quiz.i]];
      if (quiz.answered) return;
      quiz.answered = true;
      var ok = id === q.carpeta;
      if (ok) quiz.right++;
      else if (id) document.getElementById(id).classList.add('is-wrong');
      document.getElementById(q.carpeta).classList.add('is-right');
      var verdict = ok ? '¡Acertaste!' : !id ? 'Está aquí:' : isAbove(id, q.carpeta) ? 'Casi: está más adentro.' : 'No es esa.';
      var last = quiz.i === quiz.order.length - 1;
      panel.innerHTML = '<p class="mapa__count">Pregunta ' + (quiz.i + 1) + ' de ' + quiz.order.length + ' · ' + quiz.right + ' aciertos · ' + REPOS[q.repo] + '</p>' +
        '<p class="mapa__verdict ' + (ok ? 'is-right' : 'is-wrong') + '">' + esc(verdict) + '</p>' +
        '<p>' + esc(q.pregunta) + ' · <b>' + esc(layerName(byId[q.carpeta])) + '</b></p>' +
        HB.crumbs(q.repo, q.ruta) +
        (q.ficha ? '<p>' + fichaLink(q.ficha) + '</p>' : '') +
        (last ? '<p><b>Fin: ' + quiz.right + ' de ' + quiz.order.length + '.</b></p>' : '') +
        '<p class="tools"><button type="button" class="btn-sun" data-next>' + (last ? 'Otra ronda' : 'Siguiente') + '</button>' +
        '<button type="button" class="btn-pill" data-stop>Salir</button></p>';
      // After a miss, bring the right folder into view, above the practice box.
      if (!ok) document.getElementById(q.carpeta).scrollIntoView({ block: 'start' });
    }

    function start() {
      var order = data.practica.map(function (_, i) { return i; });
      for (var i = order.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = order[i]; order[i] = order[j]; order[j] = t;
      }
      quiz = { order: order, i: 0, right: 0, answered: false };
      open(null);
      panel.hidden = false;
      ask();
      $('#mapa-carpetas').scrollIntoView({ block: 'start' });
    }

    function stop() {
      quiz = null;
      panel.hidden = true;
      clearMarks();
    }

    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('button');
      if (!t) return;
      if (t.classList.contains('mapa__folder')) {
        if (quiz) answer(t.id);
        else if (selected === t.id) open(null);
        else open(t.id, true);
      } else if (t.dataset.repoBtn) {
        open(null);
        setRepo(t.dataset.repoBtn);
      } else if (t.hasAttribute('data-close')) {
        var tile = selected && document.getElementById(selected);
        open(null);
        if (tile) tile.focus();
      } else if (t.hasAttribute('data-practice')) start();
      else if (t.hasAttribute('data-stop')) stop();
      else if (t.hasAttribute('data-reveal')) answer(null);
      else if (t.hasAttribute('data-next')) {
        if (quiz.i === quiz.order.length - 1) start();
        else { quiz.i++; ask(); }
      }
    });

    // A link to a folder opens it, even if it belongs to the repo that is hidden.
    function follow() {
      var id = decodeURIComponent(location.hash.slice(1));
      if (!byId[id]) return;
      if (quiz) stop();
      open(id);
      document.getElementById(id).scrollIntoView({ block: 'start' });
    }
    window.addEventListener('hashchange', follow);

    setRepo(repo);
    // app.js scrolls to the target right after this renderer returns.
    if (byId[decodeURIComponent(location.hash.slice(1))]) setTimeout(follow, 0);
  });
})();
