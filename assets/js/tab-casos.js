/* tab-casos.js: the «Casos de uso» tab. What a use case is in this project, one flow diagram
   for each repo and the catalog of every use case (data/casos-de-uso.json), grouped by theme,
   with a repo filter and a search box. Deep link: #caso-<repo>-<Name>. */
(function () {
  'use strict';

  var REPOS = [['', 'Todos'], ['app', 'App'], ['api', 'API']];
  var CQS = { comando: 'Comando', consulta: 'Consulta' };

  // Lower case and without accents, so «sesion» finds «Sesión».
  function plain(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  // Escapes a text and turns `name` into <code>name</code>.
  function rich(s, HB) {
    return HB.esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function searchText(c) {
    var parts = [c.nombre, c.repo, c.tema, c.ruta, c.que_hace, c.disparador, c.cqs, c.ebr, c.abr, c.cqs_nota, c.aspectos.join(' ')];
    c.puertos.forEach(function (p) { parts.push(p.nombre, p.para); });
    c.preguntas.forEach(function (q) { parts.push(q.p, q.r); });
    return plain(parts.join(' '));
  }

  /* ------------------------------------------------ the flow diagrams -- */

  function step(s, repo, HB) {
    return '<div class="flow__step capa-' + s.capa + '">' +
      '<p class="flow__who">' + rich(s.quien, HB) + ' <span class="flow__layer">Capa ' + s.capa + '</span></p>' +
      '<p>' + rich(s.hace, HB) + '</p>' +
      (s.ruta ? HB.crumbs(repo, s.ruta) : '') + '</div>';
  }

  var ARROW = '<div class="flow__arrow" aria-hidden="true">↓</div>';

  function flow(f, HB) {
    var core = step(f.caso, f.repo, HB) + ARROW +
      '<p class="flow__label">Por dentro, en orden</p><ol class="flow__inside">' +
      f.dentro.map(function (s) { return '<li>' + step(s, f.repo, HB) + '</li>'; }).join('') + '</ol>';
    // Each aspect is a frame around what it wraps; the first one is the outer frame.
    var wrapped = f.aspectos.reduceRight(function (inner, a) {
      return '<div class="flow__wrap"><p class="flow__who">' + rich(a.quien, HB) + ' <span class="flow__layer">envuelve</span></p>' +
        '<p>' + rich(a.hace, HB) + '</p>' + HB.crumbs(f.repo, a.ruta) + ARROW + inner + '</div>';
    }, core);
    var before = f.antes.map(function (s) { return step(s, f.repo, HB); }).join(ARROW);
    var after = f.despues.map(function (s) { return step(s, f.repo, HB); }).join(ARROW);
    return '<details class="card flow" id="caso-' + HB.esc(f.id) + '">' +
      '<summary><span class="flow__title">' + rich(f.titulo, HB) + '</span><span class="flow__sum">' + rich(f.resumen, HB) + '</span></summary>' +
      '<div class="flow__body">' + before + ARROW + wrapped + ARROW + after +
      '<p class="flow__say"><b>Para decirlo en una frase</b>' + rich(f.frase, HB) + '</p>' +
      (f.documento ? '<p class="casos__more"><a href="' + HB.esc(HB.ghUrl(f.repo, f.documento.ruta)) + '" target="_blank" rel="noopener">' + HB.esc(f.documento.texto) + '</a></p>' : '') +
      '</div></details>';
  }

  /* ------------------------------------------------------ one use case -- */

  function links(c, HB) {
    var html = '';
    if (c.diagrama) {
      html += '<h4>Ver en el diagrama</h4><div class="chips"><a class="chip ficha__class" href="arquitectura/#' + HB.esc(c.diagrama) + '">' +
        HB.esc(c.nombre) + (c.repo === 'api' ? ' <small>API</small>' : '') + '</a></div>';
    }
    if (c.fichas.length) {
      html += '<h4>Fichas</h4><ul class="casos__links">' + c.fichas.map(function (f) {
        return '<li><a href="#ficha-' + HB.esc(f.id) + '">Ficha ' + HB.esc(f.numero) + ': ' + rich(f.titulo, HB) + '</a></li>';
      }).join('') + '</ul>';
    }
    if (c.banco.length) {
      html += '<details class="casos__bank"><summary>Preguntas del simulacro que lo nombran (' + c.banco.length + ')</summary><ul class="casos__links">' +
        c.banco.map(function (q) {
          return '<li><a href="#pregunta-' + HB.esc(q.id) + '">' + rich(q.pregunta, HB) + '</a></li>';
        }).join('') + '</ul></details>';
    }
    return html;
  }

  function card(c, HB) {
    var ports = c.puertos.length ? '<ul class="casos__ports">' + c.puertos.map(function (p) {
      return '<li><b>' + rich(p.nombre, HB) + '</b>: ' + rich(p.para, HB) + '</li>';
    }).join('') + '</ul>' : '<p>Ninguno.</p>';
    var chain = c.aspectos.concat([c.nombre]).map(function (a, i) {
      return '<span class="chip' + (i === c.aspectos.length ? ' chip-capa capa-2' : '') + '">' + HB.esc(a) + '</span>';
    }).join('<span class="casos__then" aria-label="envuelve a">›</span>');
    var tests = c.pruebas.map(function (p) { return HB.crumbs(c.repo, p); }).join('');
    return '<details class="card caso" id="caso-' + HB.esc(c.id) + '">' +
      '<summary><span class="caso__meta">' + (c.repo === 'api' ? 'API' : 'App') + ' · ' + CQS[c.cqs] + '</span>' +
        '<span class="caso__name">' + HB.esc(c.nombre) + '</span>' +
        '<span class="caso__what">' + rich(c.que_hace, HB) + '</span></summary>' +
      '<div class="caso__body">' +
        HB.crumbs(c.repo, c.ruta, [c.linea]) +
        '<h4>Quién lo dispara</h4><p>' + rich(c.disparador, HB) + '</p>' +
        '<h4>Puertos y colaboradores</h4>' + ports +
        '<h4>Aspectos, de afuera hacia adentro</h4><div class="casos__chain">' + chain + '</div>' +
          (c.aspectos_nota ? '<p>' + rich(c.aspectos_nota, HB) + '</p>' : '') +
        '<h4>Comando o consulta (CQS)</h4><p><b>' + CQS[c.cqs] + '.</b> ' + rich(c.cqs_nota, HB) + '</p>' +
        '<h4>Reglas de negocio del dominio que orquesta</h4><p>' + rich(c.ebr, HB) + '</p>' +
        '<h4>Lo que hace él mismo (regla de aplicación)</h4><p>' + rich(c.abr, HB) + '</p>' +
        '<h4>Cómo se prueba (Testing API)</h4>' + (tests || '<p>No tiene Testing API propia.</p>') +
        '<div class="casos__qa"><h4>Preguntas probables</h4>' + c.preguntas.map(function (q) {
          return '<p class="ficha__q">' + rich(q.p, HB) + '</p><p>' + rich(q.r, HB) + '</p>';
        }).join('') + '</div>' +
        links(c, HB) +
        '<p class="ficha__self"><a href="#caso-' + HB.esc(c.id) + '">Enlace a este caso de uso</a></p>' +
      '</div></details>';
  }

  HB.register('casos', function (data, el) {
    var list = data.casos;
    var themes = [];
    list.forEach(function (c) { if (themes.indexOf(c.tema) === -1) themes.push(c.tema); });
    var repo = '';

    el.innerHTML =
      '<div class="casos__intro">' + data.explicacion.map(function (e) {
        return '<div class="sign"><h2>' + rich(e.titulo, HB) + '</h2><p class="casos__sum">' + rich(e.resumen, HB) + '</p><ul>' +
          e.puntos.map(function (p) { return '<li>' + rich(p, HB) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div>' +
      '<h2 class="casos__h">Dos flujos de principio a fin</h2>' +
      '<div class="casos__flows">' + data.flujos.map(function (f) { return flow(f, HB); }).join('') + '</div>' +
      '<h2 class="casos__h">El catálogo</h2>' +
      '<div class="tools" role="group" aria-label="Filtrar por repositorio">' + REPOS.map(function (r) {
        var n = r[0] ? list.filter(function (c) { return c.repo === r[0]; }).length : list.length;
        return '<button type="button" class="btn-pill" data-repo="' + r[0] + '" aria-pressed="' + (r[0] === '') + '">' +
          r[1] + ' <small>' + n + '</small></button>';
      }).join('') + '</div>' +
      '<div class="tools">' +
        '<label class="sr" for="casos-q">Buscar un caso de uso</label>' +
        '<input class="search" id="casos-q" type="search" placeholder="Buscar: ApplyMove, ranking, sesión, un puerto…">' +
      '</div>' +
      '<p class="ficha__count" aria-live="polite"></p>' +
      themes.map(function (t) {
        return '<section class="casos__group"><h3>' + HB.esc(t) + '</h3><div class="casos__list">' +
          list.filter(function (c) { return c.tema === t; }).map(function (c) { return card(c, HB); }).join('') +
          '</div></section>';
      }).join('');

    var cards = Array.prototype.slice.call(el.querySelectorAll('.caso'));
    var byId = {};
    list.forEach(function (c) { byId['caso-' + c.id] = c; });
    var haystack = cards.map(function (node) { return searchText(byId[node.id]); });
    var q = el.querySelector('#casos-q');
    var count = el.querySelector('.ficha__count');

    function apply() {
      var words = plain(q.value).split(/\s+/).filter(Boolean);
      var n = 0;
      cards.forEach(function (node, i) {
        node.hidden = (repo && byId[node.id].repo !== repo) || !words.every(function (w) { return haystack[i].indexOf(w) !== -1; });
        if (!node.hidden) n++;
      });
      el.querySelectorAll('.casos__group').forEach(function (g) { g.hidden = !g.querySelector('.caso:not([hidden])'); });
      count.textContent = n === 0 ? 'Ningún caso de uso coincide.' : n === 1 ? '1 caso de uso' : n + ' casos de uso';
    }

    function pick(r) {
      repo = r;
      el.querySelectorAll('[data-repo]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-repo') === r));
      });
      apply();
    }

    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-repo]');
      if (b) pick(b.getAttribute('data-repo'));
    });
    q.addEventListener('input', apply);

    // A deep link to a card that the filter hides clears the filter first.
    window.addEventListener('hashchange', function () {
      var id = decodeURIComponent(location.hash.slice(1));
      var target = id.indexOf('caso-') === 0 && document.getElementById(id);
      if (!target) return;
      if (target.hidden || (target.closest('.casos__group') || {}).hidden) {
        q.value = '';
        pick('');
        target.scrollIntoView({ block: 'start' });
      }
      target.open = true;
    });

    apply();
  });
})();
