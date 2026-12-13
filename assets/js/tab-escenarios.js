/* tab-escenarios.js: the «Escenarios» tab (data/escenarios.json). One card for each change that the
   professor may ask for: what is created, edited and left alone, the layer of each change, the tests,
   the principle and a small SVG diagram. Deep link: #escenario-<id>. */
(function () {
  'use strict';

  var LAYERS = [
    [1, 'Dominio'], [2, 'Aplicación'], [3, 'Infraestructura: adaptadores'], [4, 'Infraestructura: drivers y pantalla'],
    [0, 'Fuera de la cebolla: pruebas, datos, configuración y documentos']
  ];
  var KINDS = { nuevo: 'nueva', editado: 'se edita', intacto: 'no se toca' };
  var ARROWS = { implementa: 'implementa', extiende: 'extiende', usa: 'usa' };

  // Escapes a text and turns `name` into <code>name</code>.
  function rich(s, HB) {
    return HB.esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function path(item, repo, HB) {
    if (!item.ruta) return '';
    return item.existe ? HB.crumbs(item.repo || repo, item.ruta) : '<p class="esc__newpath"><code>' + HB.esc(item.ruta) + '</code></p>';
  }

  /* ------------------------------------------------------- the diagram -- */

  var W = 360, BW = 170, BH = 46, GAP = 40, PAD = 6;

  function layout(rows) {
    var at = {};
    rows.forEach(function (row, r) {
      var xs = row.length === 1 ? [(W - BW) / 2] : [PAD, W - PAD - BW];
      row.forEach(function (box, i) { at[box.id] = { box: box, x: xs[i], y: PAD + r * (BH + GAP), row: r }; });
    });
    return at;
  }

  function boxSvg(n) {
    var box = n.box, cx = n.x + BW / 2;
    var size = Math.min(12.5, 160 / (0.6 * box.n.length));
    var sub = box.sub || KINDS[box.k];
    return '<g class="dg__box dg--' + box.k + (box.ext ? ' dg--ext' : '') + '">' +
      '<title>' + HBesc(box.n + ': ' + KINDS[box.k] + (box.ext ? ', punto de extensión' : '')) + '</title>' +
      '<rect x="' + n.x + '" y="' + n.y + '" width="' + BW + '" height="' + BH + '" rx="8"/>' +
      '<text class="dg__name" x="' + cx + '" y="' + (n.y + 20) + '" style="font-size:' + size.toFixed(1) + 'px">' + HBesc(box.n) + '</text>' +
      '<text class="dg__sub" x="' + cx + '" y="' + (n.y + 36) + '">' + HBesc(sub) + '</text></g>';
  }

  function arrowSvg(f, at, id) {
    var a = at[f.de], b = at[f.a];
    if (!a || !b) return '';
    var x1, y1, x2, y2;
    if (a.row === b.row) {
      var right = a.x < b.x;
      x1 = right ? a.x + BW : a.x; x2 = right ? b.x : b.x + BW; y1 = y2 = a.y + BH / 2;
    } else {
      var down = a.row < b.row;
      x1 = a.x + BW / 2; x2 = b.x + BW / 2; y1 = down ? a.y + BH : a.y; y2 = down ? b.y : b.y + BH;
    }
    var head = f.tipo === 'usa' ? 'open' : 'tri';
    return '<line class="dg__line dg__line--' + f.tipo + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
      '" marker-end="url(#' + id + '-' + head + ')"><title>' + HBesc(a.box.n + ' ' + ARROWS[f.tipo] + ' ' + b.box.n) + '</title></line>';
  }

  var HBesc;

  function diagram(s, HB) {
    var d = s.diagrama, at = layout(d.filas), id = 'dg-' + s.id;
    var h = PAD * 2 + d.filas.length * BH + (d.filas.length - 1) * GAP + 4;
    var said = d.flechas.map(function (f) { return at[f.de].box.n + ' ' + ARROWS[f.tipo] + ' ' + at[f.a].box.n; });
    var marker = function (name, w, shape) {
      return '<marker id="' + id + '-' + name + '" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="' + w + '" markerHeight="' + w +
        '" markerUnits="userSpaceOnUse" orient="auto">' + shape + '</marker>';
    };
    return '<figure class="dg">' +
      '<svg viewBox="0 0 ' + W + ' ' + h + '" role="img" aria-label="' + HB.esc('Diagrama: ' + s.titulo + '. ' + said.join('; ')) + '">' +
      '<defs>' + marker('tri', 12, '<path class="dg__tri" d="M1 1 L11 6 L1 11 Z"/>') +
      marker('open', 10, '<path class="dg__open" d="M1 1 L11 6 L1 11"/>') + '</defs>' +
      d.flechas.map(function (f) { return arrowSvg(f, at, id); }).join('') +
      Object.keys(at).map(function (k) { return boxSvg(at[k]); }).join('') + '</svg>' +
      (d.nota ? '<figcaption>' + rich(d.nota, HB) + '</figcaption>' : '') + '</figure>';
  }

  var LEGEND = '<div class="dg__legend">' +
    '<span><i class="dg__key dg__key--nuevo"></i>se crea</span>' +
    '<span><i class="dg__key dg__key--editado"></i>se edita</span>' +
    '<span><i class="dg__key dg__key--intacto"></i>no se toca</span>' +
    '<span><i class="dg__key dg__key--ext"></i>punto de extensión</span>' +
    '<span>▷ línea punteada: implementa · línea entera: extiende · flecha abierta: usa</span></div>';

  /* -------------------------------------------------------- one card -- */

  function short(ruta) {
    var parts = ruta.replace(/\/$/, '').split('/');
    return parts[parts.length - 1] + (/\/$/.test(ruta) ? '/' : '');
  }

  function layers(s, HB) {
    var rows = LAYERS.map(function (l) {
      var made = s.crea.filter(function (x) { return x.capa === l[0]; }).map(function (x) { return 'crea ' + x.nombre; });
      var edited = s.edita.filter(function (x) { return x.capa === l[0]; }).map(function (x) { return 'edita ' + short(x.ruta); });
      var all = made.concat(edited);
      if (!all.length) return '';
      return '<li class="esc__layer' + (l[0] ? ' capa-' + l[0] : '') + '"><b>' + (l[0] ? 'Capa ' + l[0] + ' · ' : '') + l[1] + '</b><span>' + HB.esc(all.join(' · ')) + '</span></li>';
    }).join('');
    return '<ul class="esc__layers">' + rows + '</ul>';
  }

  function changes(list, repo, HB, what) {
    return '<ul class="esc__changes">' + list.map(function (x) {
      return '<li class="esc__change">' + (x.nombre ? '<p><b>' + rich(x.nombre, HB) + '</b></p>' : '') +
        path(x, repo, HB) + '<p>' + rich(x[what], HB) + '</p>' +
        (x.capa ? HB.chipCapa(x.capa) : '') + '</li>';
    }).join('') + '</ul>';
  }

  function steps(s, HB) {
    if (!s.pasos) return '';
    return '<section class="esc__say"><h4>Para decirlo en voz alta, en orden</h4><ol>' + s.pasos.map(function (p) {
      return '<li><p>' + rich(p.texto, HB) + '</p><p class="esc__where"><code>' + HB.esc(p.ruta) + '</code>' +
        (p.capa ? ' <span>capa ' + p.capa + '</span>' : ' <span>pruebas</span>') + '</p></li>';
    }).join('') + '</ol>' +
      (s.registro ? '<div class="esc__register"><h4>Por qué el paso del registro</h4><p>' + rich(s.registro.texto, HB) + '</p>' +
        '<p><a href="#ficha-' + HB.esc(s.registro.ficha) + '">Ver la ficha del registro de juegos</a></p></div>' : '') + '</section>';
  }

  function card(s, HB, cards) {
    var links = s.fichas.map(function (id) {
      var f = cards[id];
      return f ? '<li><a href="#ficha-' + HB.esc(id) + '">Ficha ' + HB.esc(f.numero) + ': ' + rich(f.titulo, HB) + '</a></li>' : '';
    }).join('');
    // A scenario of the guide goes in the query too: the explorer may drop an unknown hash while it loads.
    var href = 'arquitectura/' + (/~defensa-/.test(s.boton.hash) ? '?escenario=' : '?modo=defensa') +
      (/~defensa-/.test(s.boton.hash) ? s.boton.hash : '') + '#' + s.boton.hash;
    return '<details class="card esc" id="escenario-' + HB.esc(s.id) + '">' +
      '<summary><span class="ficha__num">' + HB.esc(s.numero) + '</span><span class="ficha__head">' +
        '<span class="ficha__group">' + (s.repo === 'api' ? 'API' : 'App') + '</span>' +
        '<span class="ficha__title">' + rich(s.titulo, HB) + '</span></span></summary>' +
      '<div class="esc__body">' +
        '<p class="esc__ask"><b>Qué se pide</b>' + rich(s.pide, HB) + '</p>' +
        '<div class="esc__answer"><h4>La respuesta corta</h4><p>' + rich(s.respuesta, HB) + '</p>' +
          '<p class="esc__principle"><b>Qué demuestra:</b> ' + rich(s.principio, HB) + '</p></div>' +
        steps(s, HB) +
        diagram(s, HB) + LEGEND +
        '<p><a class="btn-sun" href="' + HB.esc(href) + '">' + HB.esc(s.boton.texto) + '</a></p>' +
        '<h4>Qué se crea</h4>' + (s.crea.length ? changes(s.crea, s.repo, HB, 'nota') : '<p>Ninguna clase nueva.</p>') +
        '<h4>Qué se edita</h4>' + changes(s.edita, s.repo, HB, 'cambio') +
        '<h4>Qué no se toca</h4><ul>' + s.no_toca.map(function (x) { return '<li>' + rich(x, HB) + '</li>'; }).join('') + '</ul>' +
        '<h4>En qué capa cae cada cambio</h4>' + layers(s, HB) +
        '<h4>Qué pruebas cambian</h4><ul>' + s.pruebas.map(function (x) { return '<li>' + rich(x, HB) + '</li>'; }).join('') + '</ul>' +
        (s.honesto ? '<p class="sim__trap"><b>Para no prometer de más:</b> ' + rich(s.honesto, HB) + '</p>' : '') +
        (links ? '<h4>Fichas</h4><ul class="casos__links">' + links + '</ul>' : '') +
        '<p class="ficha__self"><a href="#escenario-' + HB.esc(s.id) + '">Enlace a este escenario</a></p>' +
      '</div></details>';
  }

  HB.register('escenarios', function (data, el) {
    HBesc = HB.esc;
    var all = data.escenarios;
    var fichas = HB.data.fichas || [];
    var cards = {};
    (Array.isArray(fichas) ? fichas : fichas.fichas || []).forEach(function (f) { cards[f.id] = f; });

    el.innerHTML =
      '<div class="tools"><button type="button" class="btn-pill" data-esc-all aria-pressed="false">Abrir todos</button></div>' +
      '<nav class="esc__index" aria-label="Índice de escenarios">' + data.grupos.map(function (g) {
        return '<div><h3>' + HB.esc(g) + '</h3><div class="chips">' + all.filter(function (s) { return s.grupo === g; }).map(function (s) {
          return '<a class="chip" href="#escenario-' + HB.esc(s.id) + '">' + HB.esc(s.numero + '. ' + s.titulo) + '</a>';
        }).join('') + '</div></div>';
      }).join('') + '</nav>' +
      data.grupos.map(function (g) {
        return '<section class="esc__group"><h2>' + HB.esc(g) + '</h2>' +
          all.filter(function (s) { return s.grupo === g; }).map(function (s) { return card(s, HB, cards); }).join('') + '</section>';
      }).join('');

    var toggle = el.querySelector('[data-esc-all]');
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-pressed') !== 'true';
      toggle.setAttribute('aria-pressed', String(open));
      toggle.textContent = open ? 'Cerrar todos' : 'Abrir todos';
      el.querySelectorAll('.esc').forEach(function (d) { d.open = open; });
    });
  });
})();
