/* tab-fichas.js: the «Fichas» tab. One card per decision (data/fichas.json), with a group
   filter and a search box. A card holds the question, the answer in three parts, the real code
   with its key lines marked, the breadcrumbs to GitHub and the links to the class explorer.
   Deep link: #ficha-<id>. */
(function () {
  'use strict';

  var GROUPS = ['AOP', 'Genéricos', 'Patrones', 'Capas y DIP', 'DDD', 'Reglas de negocio', 'Pruebas'];

  // Lower case and without accents, so «generico» finds «Genéricos».
  function plain(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  function searchText(f) {
    var s = f.seguimiento || {};
    var parts = [f.numero, f.grupo, f.titulo, f.por_que, f.alternativa, f.concepto, s.pregunta, s.respuesta, (f.clases || []).join(' ')];
    (f.lineas_clave || []).forEach(function (k) { parts.push(k.texto); });
    (f.fragmentos || []).forEach(function (p) {
      parts.push(p.ruta);
      p.codigo.forEach(function (l) { parts.push(l.c); });
    });
    return plain(parts.join(' '));
  }

  function fragment(f, p, HB) {
    var keys = (f.lineas_clave || []).filter(function (k) {
      return k.repo === p.repo && k.ruta === p.ruta && p.clave.indexOf(k.n) !== -1;
    });
    var shown = {};
    p.codigo.forEach(function (l) { if (l.n != null) shown[l.n] = true; });
    var blocks = (f.bloques || []).filter(function (b) { return b.ruta === p.ruta && shown[b.desde]; });
    var html = '<div class="ficha__part">' + HB.crumbs(p.repo, p.ruta, p.lineas) + HB.code(p.codigo, p.clave);
    if (keys.length) {
      html += '<ul class="keys">' + keys.map(function (k) {
        return '<li><b>L' + HB.esc(k.n) + '</b><span>' + HB.esc(k.texto) + '</span></li>';
      }).join('') + '</ul>';
    }
    if (blocks.length) {
      html += '<h4>Por bloques</h4><ul class="keys">' + blocks.map(function (b) {
        return '<li><b>L' + HB.esc(b.desde) + '–' + HB.esc(b.hasta) + '</b><span>' + HB.esc(b.texto) + '</span></li>';
      }).join('') + '</ul>';
    }
    return html + '</div>';
  }

  function classLinks(f, HB) {
    if (!f.clases || !f.clases.length) return '';
    return '<div class="ficha__diagram"><h4>Ver en el diagrama</h4><div class="chips">' + f.clases.map(function (c) {
      var m = /^(app|api)-(.+)$/.exec(c);
      var repo = m ? m[1] : f.repo;
      var name = m ? m[2] : c;
      return '<a class="chip ficha__class" href="arquitectura/#' + HB.esc(repo + '-' + name) + '">' +
        HB.esc(name) + (repo === 'api' ? ' <small>API</small>' : '') + '</a>';
    }).join('') + '</div></div>';
  }

  function card(f, HB) {
    var s = f.seguimiento || {};
    var part = function (title, text) { return text ? '<h4>' + title + '</h4><p>' + HB.esc(text) + '</p>' : ''; };
    return '<details class="card ficha" id="ficha-' + HB.esc(f.id) + '">' +
      '<summary><span class="ficha__num">' + HB.esc(f.numero) + '</span>' +
        '<span class="ficha__head"><span class="ficha__group">' + HB.esc(f.grupo) +
        (f.tipo === 'funcion' ? ' · función explicada' : '') + ' · ' + (f.repo === 'api' ? 'API' : 'App') + '</span>' +
        '<span class="ficha__title">' + HB.esc(f.titulo) + '</span></span></summary>' +
      '<div class="ficha__body">' +
        part('Por qué así', f.por_que) +
        part('Qué otra forma había', f.alternativa) +
        part('El concepto del curso', f.concepto) +
        (s.pregunta ? '<div class="ficha__next"><h4>Seguramente sigue</h4><p class="ficha__q">' + HB.esc(s.pregunta) +
          '</p><p>' + HB.esc(s.respuesta) + '</p></div>' : '') +
        '<h4>El código</h4>' +
        (f.fragmentos || []).map(function (p) { return fragment(f, p, HB); }).join('') +
        classLinks(f, HB) +
        '<p class="ficha__self"><a href="#ficha-' + HB.esc(f.id) + '">Enlace a esta ficha</a></p>' +
      '</div></details>';
  }

  HB.register('fichas', function (data, el) {
    var list = (Array.isArray(data) ? data : data.fichas || []).slice().sort(function (a, b) { return a.orden - b.orden; });
    var groups = GROUPS.filter(function (g) { return list.some(function (f) { return f.grupo === g; }); });
    list.forEach(function (f) { if (groups.indexOf(f.grupo) === -1) groups.push(f.grupo); });
    var group = '';

    el.innerHTML =
      '<div class="tools" role="group" aria-label="Filtrar por grupo">' +
        [''].concat(groups).map(function (g) {
          var n = g ? list.filter(function (f) { return f.grupo === g; }).length : list.length;
          return '<button type="button" class="btn-pill" data-group="' + HB.esc(g) + '" aria-pressed="' + (g === '') + '">' +
            HB.esc(g || 'Todas') + ' <small>' + n + '</small></button>';
        }).join('') +
      '</div>' +
      '<div class="tools">' +
        '<label class="sr" for="fichas-q">Buscar en las fichas</label>' +
        '<input class="search" id="fichas-q" type="search" placeholder="Buscar: decorador, Board, agregado, un archivo…">' +
        '<button type="button" class="btn-pill" data-all>Abrir todas</button>' +
      '</div>' +
      '<p class="ficha__count" aria-live="polite"></p>' +
      '<div class="fichas">' + list.map(function (f) { return card(f, HB); }).join('') + '</div>';

    var cards = Array.prototype.slice.call(el.querySelectorAll('.ficha'));
    var haystack = list.map(searchText);
    var q = el.querySelector('#fichas-q');
    var all = el.querySelector('[data-all]');
    var count = el.querySelector('.ficha__count');

    function visible() { return cards.filter(function (c) { return !c.hidden; }); }

    function labelAll() {
      var shown = visible();
      all.textContent = shown.length && shown.every(function (c) { return c.open; }) ? 'Cerrar todas' : 'Abrir todas';
    }

    function apply() {
      var words = plain(q.value).split(/\s+/).filter(Boolean);
      cards.forEach(function (c, i) {
        var f = list[i];
        c.hidden = (group && f.grupo !== group) || !words.every(function (w) { return haystack[i].indexOf(w) !== -1; });
      });
      var n = visible().length;
      count.textContent = n === 0 ? 'Ninguna ficha coincide.' : n === 1 ? '1 ficha' : n + ' fichas';
      labelAll();
    }

    function pick(g) {
      group = g;
      el.querySelectorAll('[data-group]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-group') === g));
      });
      apply();
    }

    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-group]');
      if (b) pick(b.getAttribute('data-group'));
    });
    all.addEventListener('click', function () {
      var open = all.textContent === 'Abrir todas';
      visible().forEach(function (c) { c.open = open; });
      labelAll();
    });
    q.addEventListener('input', apply);
    cards.forEach(function (c) { c.addEventListener('toggle', labelAll); });

    // A deep link to a card that the filter hides clears the filter first.
    window.addEventListener('hashchange', function () {
      var id = decodeURIComponent(location.hash.slice(1));
      var target = id.indexOf('ficha-') === 0 && document.getElementById(id);
      if (!target || !target.hidden) return;
      q.value = '';
      pick('');
      target.open = true;
      target.scrollIntoView({ block: 'start' });
    });

    apply();
  });
})();
