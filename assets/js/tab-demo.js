/* tab-demo.js: the «Demo» tab (data/demo.json). From top to bottom: what to prepare, the answer
   to «how do you justify the layers?», and the three blocks of the demo, each with its points
   (what to show, what to ask the professor to do, what is seen, the bridge to the code) and its
   running explanation, one independent sentence after another.
   HB.capasPiece(demo, id) builds the layers piece, so the «Mapa» tab can repeat it.
   Deep links: #capas and #demo-<block>. */
(function () {
  'use strict';

  var HB = window.HB;

  function fichasById() {
    var data = HB.data.fichas || [];
    var map = {};
    (Array.isArray(data) ? data : data.fichas || []).forEach(function (f) { map[f.id] = f; });
    return map;
  }

  function fichaLinks(ids) {
    var all = fichasById();
    var links = (ids || []).filter(function (id) { return all[id]; }).map(function (id) {
      var f = all[id];
      return '<li><a href="#ficha-' + HB.esc(id) + '">Ficha ' + HB.esc(f.numero) + ': ' + HB.esc(f.titulo) + '</a></li>';
    });
    return links.length ? '<ul class="demo-links">' + links.join('') + '</ul>' : '';
  }

  function routes(list) {
    return (list || []).map(function (r) { return HB.crumbs(r[0], r[1]); }).join('');
  }

  // The layers piece. `id` is the id of its box: «capas» on this tab, another one where it repeats.
  HB.capasPiece = function (demo, id) {
    var c = demo.capas;
    var fichas = fichasById();
    var layers = c.capas.slice().sort(function (a, b) { return b.n - a.n; });
    return '<section class="sign sign--sun capas" id="' + HB.esc(id || 'capas') + '">' +
      '<span class="ribbon">Seguro la preguntan</span>' +
      '<h2>' + HB.esc(c.titulo) + '</h2>' +
      '<p class="capas__q">' + HB.esc(c.pregunta) + '</p>' +
      '<h3>La respuesta en un minuto</h3>' +
      '<ol class="capas__say">' + c.en_un_minuto.map(function (s) { return '<li>' + HB.esc(s) + '</li>'; }).join('') + '</ol>' +
      '<h3>Las cuatro capas, de afuera hacia adentro</h3>' +
      '<ol class="bands">' + layers.map(function (l) {
        return '<li class="band capa-' + l.n + '">' + HB.chipCapa(l.n) + HB.crumbs('app', l.carpeta) +
          '<p>' + HB.esc(l.tiene) + '</p><p class="band__no">' + HB.esc(l.no) + '</p></li>';
      }).join('') + '</ol>' +
      '<p class="capas__rule">' + HB.esc(c.regla) + '</p>' +
      '<h3>Tres ejemplos, uno por frontera</h3>' +
      '<div class="grid">' + c.ejemplos.map(function (e) {
        var f = fichas[e.ficha];
        return '<article class="card"><h4>' + HB.esc(e.frontera) + '</h4><p>' + HB.esc(e.texto) + '</p>' +
          HB.crumbs(e.repo, e.ruta) +
          (f ? '<p><a href="#ficha-' + HB.esc(e.ficha) + '">Ver la ficha ' + HB.esc(f.numero) + '</a></p>' : '') + '</article>';
      }).join('') + '</div>' +
      '<h3>Cómo se comprueba</h3><p>' + HB.esc(c.comprobacion) + '</p>' +
      (fichas['capas-gate-arquitectura'] ? '<p><a href="#ficha-capas-gate-arquitectura">Ver la ficha de la comprobación</a></p>' : '') +
      '<h3>Lo mismo en la API</h3><p>' + HB.esc(c.api.texto) + '</p>' +
      c.api.rutas.map(function (r) { return HB.crumbs('api', r); }).join('') +
      '<h3>Lo que suele seguir</h3>' +
      c.repreguntas.map(function (q) {
        return '<details class="demo-more"><summary>' + HB.esc(q.p) + '</summary><p>' + HB.esc(q.r) + '</p></details>';
      }).join('') +
      '</section>';
  };

  function prep(p) {
    return '<details class="card demo-prep"><summary><b>' + HB.esc(p.titulo) + '</b> <small>' + p.puntos.length + ' cosas</small></summary><ul>' +
      p.puntos.map(function (x) {
        return '<li><b>' + HB.esc(x.que) + '</b> ' + HB.esc(x.detalle) +
          (x.enlace ? ' <a href="' + HB.esc(x.enlace.href) + '" target="_blank" rel="noopener">' + HB.esc(x.enlace.texto) + '</a>' : '') + '</li>';
      }).join('') + '</ul></details>';
  }

  function point(p) {
    var row = function (label, text) { return '<dt>' + label + '</dt><dd>' + HB.esc(text) + '</dd>'; };
    return '<details class="card demo-point"><summary><span class="demo-point__title">' + HB.esc(p.titulo) + '</span>' +
      '<span class="demo-point__ask">' + HB.esc(p.pedir) + '</span></summary>' +
      '<dl>' + row('Qué mostrar', p.mostrar) + row('Pedirle al profesor', p.pedir) + row('Qué se ve', p.ve) + '</dl>' +
      '<p class="demo-bridge"><b>Frase puente</b> ' + HB.esc(p.puente) + '</p>' +
      routes(p.rutas) + fichaLinks(p.fichas) + '</details>';
  }

  function block(b, i) {
    return '<section class="demo-block" id="' + HB.esc(b.id) + '">' +
      '<header class="demo-block__head">' + HB.stone('var(--hb-tone-' + (i + 1) + ')', 'var(--hb-cloud)') +
      '<div><p class="panel__kicker">Bloque ' + (i + 1) + '</p><h2>' + HB.esc(b.titulo) + '</h2><p>' + HB.esc(b.idea) + '</p></div></header>' +
      '<h3>Los puntos</h3><div class="demo-points">' + b.puntos.map(point).join('') + '</div>' +
      '<div class="sign demo-talk"><h3>El discurso continuo</h3>' +
      '<p class="demo-talk__hint">Cada frase va sola: salten, cambien el orden o retomen donde otro lo dejó.</p>' +
      '<ol>' + b.hilo.map(function (h) {
        return '<li><span class="demo-talk__when">' + HB.esc(h.cuando) + '</span><p>' + HB.esc(h.di) + '</p></li>';
      }).join('') + '</ol></div></section>';
  }

  HB.register('demo', function (data, el) {
    var jumps = [['capas', 'La separación por capas']].concat(data.bloques.map(function (b, i) {
      return [b.id, (i + 1) + '. ' + b.titulo];
    }));
    el.innerHTML =
      prep(data.preparacion) +
      '<nav class="tools" aria-label="Ir a una parte de la demo">' + jumps.map(function (j) {
        return '<a class="btn-pill" href="#' + HB.esc(j[0]) + '">' + HB.esc(j[1]) + '</a>';
      }).join('') + '</nav>' +
      HB.capasPiece(data, 'capas') +
      data.bloques.map(block).join('');
  });
})();
