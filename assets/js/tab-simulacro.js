/* tab-simulacro.js: the «Simulacro» tab. The question bank (data/simulacro.json) as a list
   or one card at a time, with filters by exam, type, topic and mark, a search box and a
   counter of «La sabía» and «Repasar» kept in localStorage.
   Deep link: #pregunta-<id>. In the texts, `backticks` are code and a blank line splits paragraphs. */
(function () {
  'use strict';

  var PARCIALES = [[1, 'Parcial 1'], [2, 'Parcial 2'], [3, 'Parcial 3'], ['proyecto', 'Proyecto']];
  var KNOWN = 'ok';
  var AGAIN = 'again';

  // Lower case and without accents, so «generico» finds «Genéricos».
  function plain(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  HB.register('simulacro', function (data, el, HB) {
    var list = Array.isArray(data) ? data : data.preguntas || [];
    var byId = {};
    list.forEach(function (p) { byId[p.id] = p; });

    var saved = HB.store.get('simulacro', {});
    var marks = saved && typeof saved === 'object' ? saved : {};
    var mode = HB.store.get('simulacro.modo', 'lista') === 'tarjeta' ? 'tarjeta' : 'lista';
    var parcial = '';
    var current = null;   // the question on the card
    var revealed = false;

    function rich(text) {
      return HB.esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');
    }

    // Paragraphs; a paragraph of «1. …» lines becomes a numbered list.
    function blocks(text) {
      return String(text || '').split(/\n\s*\n/).map(function (b) {
        var lines = b.trim().split('\n');
        if (lines.every(function (l) { return /^\d+\.\s/.test(l); })) {
          return '<ol>' + lines.map(function (l) { return '<li>' + rich(l.replace(/^\d+\.\s+/, '')) + '</li>'; }).join('') + '</ol>';
        }
        return '<p>' + rich(lines.join(' ')) + '</p>';
      }).join('');
    }

    function meta(p) {
      var label = PARCIALES.filter(function (x) { return x[0] === p.parcial; })[0];
      return HB.esc(p.tema) + ' · ' + HB.esc(p.tipo) + ' · ' + HB.esc(label ? label[1] : p.parcial);
    }

    function links(p) {
      return (p.enlaces || []).map(function (l) {
        var href = l.tipo === 'ficha' ? '#ficha-' + l.id : 'arquitectura/#' + l.id;
        return '<a class="chip sim__link sim__link--' + HB.esc(l.tipo) + '" href="' + HB.esc(href) + '">' + HB.esc(l.texto) + '</a>';
      }).join('');
    }

    function answer(p) {
      var chips = links(p);
      return '<div class="sim__short"><h4>Para decirlo en voz alta</h4><p>' + rich(p.respuesta_corta) + '</p></div>' +
        '<h4>La explicación</h4>' + blocks(p.explicacion) +
        (p.trampa ? '<div class="sim__trap"><h4>La trampa</h4><p>' + rich(p.trampa) + '</p></div>' : '') +
        ((p.rutas || []).length ? '<h4>Para abrir</h4>' + p.rutas.map(function (r) { return HB.crumbs(r.repo, r.ruta); }).join('') : '') +
        (chips ? '<h4>Ver también</h4><div class="chips">' + chips + '</div>' : '');
    }

    function markButtons(p) {
      var m = marks[p.id];
      return '<div class="tools sim__marks" role="group" aria-label="Cómo te fue">' +
        '<button type="button" class="btn-pill sim__ok" data-mark="' + KNOWN + '" data-id="' + HB.esc(p.id) + '" aria-pressed="' + (m === KNOWN) + '">La sabía</button>' +
        '<button type="button" class="btn-pill sim__again" data-mark="' + AGAIN + '" data-id="' + HB.esc(p.id) + '" aria-pressed="' + (m === AGAIN) + '">Repasar</button>' +
        '</div>';
    }

    function item(p) {
      return '<details class="card sim__item" id="pregunta-' + HB.esc(p.id) + '" data-mark="' + HB.esc(marks[p.id] || '') + '">' +
        '<summary><span class="sim__meta">' + meta(p) + '</span><span class="sim__q">' + rich(p.pregunta) + '</span></summary>' +
        '<div class="sim__body"></div></details>';
    }

    function options(label, values) {
      return '<option value="">' + HB.esc(label) + '</option>' + values.map(function (v) {
        return '<option value="' + HB.esc(v[0]) + '">' + HB.esc(v[1]) + '</option>';
      }).join('');
    }

    function distinct(key) {
      var out = [];
      list.forEach(function (p) { if (out.indexOf(p[key]) === -1) out.push(p[key]); });
      return out.sort(function (a, b) { return a.localeCompare(b, 'es'); }).map(function (v) {
        var n = list.filter(function (p) { return p[key] === v; }).length;
        return [v, v + ' (' + n + ')'];
      });
    }

    var parciales = PARCIALES.filter(function (x) { return list.some(function (p) { return p.parcial === x[0]; }); });

    el.innerHTML =
      '<div class="sign sim__score">' +
        '<p class="sim__tally" aria-live="polite"></p>' +
        '<div class="sim__meter" aria-hidden="true"><i class="sim__meter-ok"></i><i class="sim__meter-again"></i></div>' +
        '<div class="tools">' +
          '<button type="button" class="btn-pill" data-mode="lista">Lista</button>' +
          '<button type="button" class="btn-pill" data-mode="tarjeta">Modo tarjeta</button>' +
          '<button type="button" class="btn-pill sim__reset" data-reset>Reiniciar contador</button>' +
        '</div>' +
      '</div>' +
      '<div class="tools" role="group" aria-label="Filtrar por parcial">' +
        [['', 'Todas']].concat(parciales).map(function (x) {
          var n = x[0] === '' ? list.length : list.filter(function (p) { return p.parcial === x[0]; }).length;
          return '<button type="button" class="btn-pill" data-parcial="' + HB.esc(x[0]) + '" aria-pressed="' + (x[0] === '') + '">' +
            HB.esc(x[1]) + ' <small>' + n + '</small></button>';
        }).join('') +
      '</div>' +
      '<div class="tools">' +
        '<label class="sr" for="sim-tema">Tema</label><select class="select" id="sim-tema">' + options('Todos los temas', distinct('tema')) + '</select>' +
        '<label class="sr" for="sim-tipo">Tipo de pregunta</label><select class="select" id="sim-tipo">' + options('Todos los tipos', distinct('tipo')) + '</select>' +
        '<label class="sr" for="sim-marca">Marca</label><select class="select" id="sim-marca">' +
          options('Marcadas y sin marcar', [['none', 'Sin marcar'], [AGAIN, 'Para repasar'], [KNOWN, 'Las que sabía']]) + '</select>' +
        '<label class="sr" for="sim-q">Buscar en las preguntas</label>' +
        '<input class="search" id="sim-q" type="search" placeholder="Buscar: agregación, Board, sesión, Liskov…">' +
      '</div>' +
      '<p class="sim__count" aria-live="polite"></p>' +
      '<div class="sim__list">' + list.map(item).join('') + '</div>' +
      '<div class="sim__card"></div>';

    var $ = function (sel) { return el.querySelector(sel); };
    var listBox = $('.sim__list');
    var cardBox = $('.sim__card');
    var cards = Array.prototype.slice.call(el.querySelectorAll('.sim__item'));
    var haystack = list.map(function (p) {
      return plain([p.pregunta, p.respuesta_corta, p.explicacion, p.trampa, p.tema, p.tipo,
        (p.rutas || []).map(function (r) { return r.ruta; }).join(' '),
        (p.enlaces || []).map(function (l) { return l.texto; }).join(' ')].join(' ').replace(/`/g, ''));
    });

    function filtered() {
      var words = plain($('#sim-q').value).split(/\s+/).filter(Boolean);
      var tema = $('#sim-tema').value;
      var tipo = $('#sim-tipo').value;
      var marca = $('#sim-marca').value;
      return list.filter(function (p, i) {
        if (parcial !== '' && String(p.parcial) !== parcial) return false;
        if (tema && p.tema !== tema) return false;
        if (tipo && p.tipo !== tipo) return false;
        if (marca && (marks[p.id] || 'none') !== marca) return false;
        return words.every(function (w) { return haystack[i].indexOf(w) !== -1; });
      });
    }

    function tally() {
      var ok = 0;
      var again = 0;
      list.forEach(function (p) {
        if (marks[p.id] === KNOWN) ok++;
        else if (marks[p.id] === AGAIN) again++;
      });
      $('.sim__tally').innerHTML = '<span><b>' + ok + '</b> la sabía</span><span><b>' + again + '</b> para repasar</span><span><b>' +
        (list.length - ok - again) + '</b> sin marcar</span>';
      $('.sim__meter-ok').style.width = (100 * ok / list.length) + '%';
      $('.sim__meter-again').style.width = (100 * again / list.length) + '%';
    }

    // A random question of the filtered set: not the one on the card, and the ones already
    // known only when nothing else is left.
    function draw() {
      var pool = filtered();
      var open = pool.filter(function (p) { return marks[p.id] !== KNOWN; });
      if (open.length) pool = open;
      if (pool.length > 1 && current) pool = pool.filter(function (p) { return p.id !== current.id; });
      current = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
      revealed = false;
    }

    function paintCard() {
      if (!current) {
        cardBox.innerHTML = '<div class="card"><p>Ninguna pregunta coincide con los filtros.</p></div>';
        return;
      }
      cardBox.innerHTML =
        '<div class="sign sim__flash">' +
          '<p class="sim__meta">' + meta(current) + '</p>' +
          '<p class="sim__q" tabindex="-1">' + rich(current.pregunta) + '</p>' +
          (revealed
            ? '<div class="sim__body">' + answer(current) + '</div>' + markButtons(current) +
              '<div class="tools"><button type="button" class="btn-pill" data-next>Otra pregunta</button></div>'
            : '<p class="sim__hint">Respóndela en voz alta antes de mirar.</p>' +
              '<div class="tools"><button type="button" class="btn-sun" data-reveal>Ver respuesta</button>' +
              '<button type="button" class="btn-pill" data-next>Otra pregunta</button></div>') +
        '</div>';
    }

    function focusCard() {
      var q = cardBox.querySelector('.sim__q');
      if (!q) return;
      q.focus({ preventScroll: true });
      cardBox.scrollIntoView({ block: 'start' });
    }

    function apply() {
      var shown = filtered();
      var ids = {};
      shown.forEach(function (p) { ids[p.id] = true; });
      cards.forEach(function (c, i) { c.hidden = !ids[list[i].id]; });
      var n = shown.length;
      $('.sim__count').textContent = n === 0 ? 'Ninguna pregunta coincide.' : n === 1 ? '1 pregunta' : n + ' preguntas';
      listBox.hidden = mode !== 'lista';
      cardBox.hidden = mode !== 'tarjeta';
      el.querySelectorAll('[data-mode]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode));
      });
      if (mode === 'tarjeta') {
        if (!current || !ids[current.id]) draw();
        paintCard();
      }
    }

    function pickParcial(value) {
      parcial = value;
      el.querySelectorAll('[data-parcial]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-parcial') === value));
      });
    }

    // The answer of a list item is built when it opens the first time.
    function fill(card) {
      var body = card.querySelector('.sim__body');
      if (body.firstChild) return;
      var p = byId[card.id.slice('pregunta-'.length)];
      body.innerHTML = answer(p) + markButtons(p) +
        '<p class="sim__self"><a href="#pregunta-' + HB.esc(p.id) + '">Enlace a esta pregunta</a></p>';
    }

    function setMark(id, value) {
      if (marks[id] === value) delete marks[id];
      else marks[id] = value;
      HB.store.set('simulacro', marks);
      var card = document.getElementById('pregunta-' + id);
      card.setAttribute('data-mark', marks[id] || '');
      el.querySelectorAll('[data-mark][data-id="' + id + '"]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(marks[id] === b.getAttribute('data-mark')));
      });
      tally();
    }

    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-parcial')) {
        pickParcial(b.getAttribute('data-parcial'));
        apply();
      } else if (b.hasAttribute('data-mode')) {
        mode = b.getAttribute('data-mode');
        HB.store.set('simulacro.modo', mode);
        apply();
      } else if (b.hasAttribute('data-mark')) {
        var id = b.getAttribute('data-id');
        setMark(id, b.getAttribute('data-mark'));
        // On the card, a mark goes on to the next question.
        if (mode === 'tarjeta' && marks[id]) {
          draw();
          apply();
          focusCard();
        }
      } else if (b.hasAttribute('data-reveal')) {
        revealed = true;
        paintCard();
        focusCard();
      } else if (b.hasAttribute('data-next')) {
        draw();
        paintCard();
        focusCard();
      } else if (b.hasAttribute('data-reset')) {
        if (!window.confirm('¿Borrar las marcas de «La sabía» y «Repasar»?')) return;
        marks = {};
        HB.store.set('simulacro', marks);
        cards.forEach(function (c) {
          c.setAttribute('data-mark', '');
          c.querySelector('.sim__body').innerHTML = '';
          if (c.open) fill(c);
        });
        tally();
        apply();
      }
    });

    cards.forEach(function (c) {
      c.addEventListener('toggle', function () { if (c.open) fill(c); });
    });
    el.querySelectorAll('select').forEach(function (s) { s.addEventListener('change', apply); });
    $('#sim-q').addEventListener('input', apply);

    // A deep link shows the list, without filters, with that question open.
    function follow() {
      var id = decodeURIComponent(location.hash.slice(1));
      if (id.indexOf('pregunta-') !== 0) return;
      var target = document.getElementById(id);
      if (!target) return;
      mode = 'lista';
      pickParcial('');
      $('#sim-q').value = '';
      el.querySelectorAll('select').forEach(function (s) { s.value = ''; });
      apply();
      target.open = true;
      fill(target);
      target.scrollIntoView({ block: 'start' });
    }
    window.addEventListener('hashchange', follow);

    tally();
    apply();
    follow();
  });
})();
