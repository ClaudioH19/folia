/* Diarios de proyecto · el libro (hojas lineales, 1 o 2 columnas) y marcas de lectura. Sin dependencias.
   No hay pestañas ni submenús: cada hoja se lee de arriba abajo y se pasa con botones, teclado o deslizando el dedo. */
(function () {
  const guardado = window.guardadoDiario || window.localStorage;
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var base = 'diario:' + location.pathname.split('/').slice(-2).join('/') + ':';

  function guardar(k, v) { try { guardado.setItem(base + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  function cargar(k) { try { return JSON.parse(guardado.getItem(base + k) || 'null'); } catch (e) { return null; } }

  // ───────── copiar comandos ─────────
  async function copiar(texto) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto);
        return true;
      }
    } catch (e) { /* El portapapeles puede requerir permisos. */ }
    const foco = document.activeElement;
    const campo = document.createElement('textarea');
    campo.value = texto;
    campo.style.position = 'fixed';
    campo.style.opacity = '0';
    document.body.appendChild(campo);
    campo.select();
    try {
      return document.execCommand('copy');
    } catch (e) {
      return false;
    } finally {
      campo.remove();
      foco?.focus({ preventScroll: true });
    }
  }
  const estadoCopia = $('#estado-copia');
  $$('[data-copiar]').forEach(function (boton) {
    let restaurar;
    boton.addEventListener('click', async function () {
      const pre = $('pre', boton.closest('.cmd'));
      if (!pre) return;
      const copiado = await copiar(pre.textContent);
      const mensaje = copiado ? 'Código copiado' : 'No se pudo copiar el código';
      clearTimeout(restaurar);
      boton.dataset.estadoCopia = copiado ? 'ok' : 'error';
      boton.title = mensaje;
      if (estadoCopia) estadoCopia.textContent = mensaje;
      restaurar = setTimeout(function () {
        delete boton.dataset.estadoCopia;
        boton.title = 'Copiar código';
      }, 1600);
    });
  });

  // ───────── marcas «listo cuando…» (se conservan en este navegador) ─────────
  var marcas = cargar('marcas') || {};
  function resumenMarcas() {
    $$('[data-checks-de]').forEach(function (el) {
      var cap = el.getAttribute('data-checks-de'), cajas = $$('.hoja[data-cap="' + cap + '"] [data-ck]');
      var hechas = cajas.filter(function (c) { return c.checked; }).length;
      el.textContent = cajas.length ? 'Marcaste ' + hechas + ' de ' + cajas.length + ' comprobaciones de este capítulo.' : '';
    });
  }
  $$('[data-ck]').forEach(function (c) {
    c.checked = !!marcas[c.getAttribute('data-ck')];
    c.addEventListener('change', function () { marcas[c.getAttribute('data-ck')] = c.checked; guardar('marcas', marcas); resumenMarcas(); });
  });
  $$('[data-reiniciar]').forEach(function (b) {
    b.addEventListener('click', function () {
      var cap = b.getAttribute('data-reiniciar');
      $$('.hoja[data-cap="' + cap + '"] [data-ck]').forEach(function (c) { c.checked = false; delete marcas[c.getAttribute('data-ck')]; });
      guardar('marcas', marcas); resumenMarcas();
    });
  });
  resumenMarcas();

  // ───────── diagramas: pasar el cursor por la leyenda resalta el nodo ─────────
  $$('.fig').forEach(function (f) {
    const lienzo=$('.lienzo',f), svg=lienzo?.querySelector('svg');
    if(svg){
      const boton=document.createElement('button');
      boton.type='button'; boton.className='escala-diagrama';
      boton.textContent='Ampliar diagrama'; boton.setAttribute('aria-pressed','false');
      lienzo.after(boton);
      lienzo.style.setProperty('--ancho-detalle',svg.viewBox.baseVal.width+'px');
      lienzo.setAttribute('role','region');lienzo.setAttribute('aria-label','Detalle del diagrama');
      function cambiarEscala(){
        const ampliar=lienzo.classList.toggle('ampliado');
        boton.setAttribute('aria-pressed',String(ampliar));boton.textContent=ampliar?'Ajustar a la página':'Ampliar diagrama';
        if(ampliar){lienzo.tabIndex=0;lienzo.focus({preventScroll:true});}
        else {lienzo.removeAttribute('tabindex');lienzo.scrollTo(0,0);}
      }
      boton.addEventListener('click',cambiarEscala);
      let primerToque;
      boton.addEventListener('touchstart',e=>{primerToque=e.touches.length===1?e.touches[0]:null;},{passive:true});
      boton.addEventListener('touchcancel',()=>{primerToque=null;});
      boton.addEventListener('touchend',e=>{
        const fin=e.changedTouches[0],inicio=primerToque;primerToque=null;
        if(!inicio || e.touches.length || Math.hypot(fin.clientX-inicio.clientX,fin.clientY-inicio.clientY)>8)return;
        e.preventDefault();cambiarEscala();
      },{passive:false});
      let agarre;
      lienzo.addEventListener('pointerdown',e=>{
        if(e.pointerType!=='mouse' || e.button!==0 || !lienzo.classList.contains('ampliado'))return;
        agarre={id:e.pointerId,x:e.clientX,y:e.clientY,left:lienzo.scrollLeft,top:lienzo.scrollTop};
        lienzo.setPointerCapture(e.pointerId);e.preventDefault();
      });
      lienzo.addEventListener('pointermove',e=>{
        if(agarre?.id===e.pointerId)lienzo.scrollTo(agarre.left+agarre.x-e.clientX,agarre.top+agarre.y-e.clientY);
      });
      lienzo.addEventListener('lostpointercapture',()=>{agarre=null;});
    }
    $$('.ln li[data-nodo]', f).forEach(function (li) {
      var n = $('.nodo[data-nodo="' + li.getAttribute('data-nodo') + '"]', f);
      if (!n) return;
      function on(v) { n.classList.toggle('sel', v); li.classList.toggle('sel', v); }
      li.addEventListener('mouseenter', function () { on(true); }); li.addEventListener('mouseleave', function () { on(false); });
      n.addEventListener('mouseenter', function () { on(true); }); n.addEventListener('mouseleave', function () { on(false); });
    });
  });

  // ───────── el libro ─────────
  var libro = $('#libro');
  if (!libro) return;
  var hojas = $$('.hoja', libro), N = hojas.length;
  var pantallaDoble = matchMedia('(min-width: 1000px)');
  const posicion = $('.posicion'), continuar = $('[data-continuar]');
  const indices = new Map(hojas.map((h, i) => [h.id, i]));
  let visibles = hojas.filter(h => !h.hidden);
  let actual = 0, comienzo = -1, cantidad = 0;
  const porId = id => indices.get(id) ?? -1;
  function dibujar(destino) {
    const paso = pantallaDoble.matches ? 2 : 1, inicio = destino - destino % paso;
    const siguientes = hojas.slice(inicio, inicio + paso);
    for (const h of visibles) if (!siguientes.includes(h)) h.hidden = true;
    siguientes.forEach((h, i) => {
      if (h.hidden) { h.hidden = false; $('.hoja-in', h).scrollTop = 0; }
      h.dataset.lado = siguientes.length === 1 ? 'unica' : i === 0 ? 'izquierda' : 'derecha';
      $('[data-prev]', h).disabled = inicio === 0;
      $('[data-next]', h).disabled = inicio + paso >= N;
    });
    visibles = siguientes; comienzo = inicio; cantidad = paso; actual = destino;
    libro.dataset.pagina = hojas[destino].id;
    libro.dispatchEvent(new Event('pagina'));
    const fin = Math.min(N, inicio + paso);
    posicion.textContent = fin === inicio + 1 ? 'Página ' + fin + ' de ' + N : 'Páginas ' + (inicio + 1) + '–' + fin + ' de ' + N;
    const retomar = porId(cargar('ultima'));
    continuar.hidden = retomar < 2;
    if (retomar >= 2) { continuar.href = '#' + hojas[retomar].id; continuar.textContent = 'Retomar en la página ' + (retomar + 1); }
  }
  function ir(destino, historial = false) {
    if (destino < 0 || destino >= N) return;
    if (!historial && destino !== actual) {
      try { history.pushState(null, '', '#' + hojas[destino].id); } catch { location.hash = hojas[destino].id; }
    }
    if (destino > 1) guardar('ultima', hojas[destino].id);
    dibujar(destino);
    $('.hoja-in', hojas[destino]).scrollTop = 0;
    $('h1,h2', hojas[destino])?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  const inicial = Math.max(0, porId(location.hash.slice(1)));
  if (inicial > 1) guardar('ultima', hojas[inicial].id);
  dibujar(inicial);
  pantallaDoble.addEventListener('change', () => dibujar(actual));
  window.addEventListener('hashchange', () => ir(porId(location.hash.slice(1) || 'portada'), true));
  // Sobre el papel se conserva el scroll nativo. Los márgenes desplazan el folio que tienen debajo.
  libro.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented ||
        !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) ||
        e.target.closest('.hoja-in,.pestanas-personales,select,input,textarea')) return;
    const cuerpo = $('.hoja-in', e.target.closest('article.hoja') || hojas[actual]);
    e.preventDefault();
    const unidad = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? cuerpo.clientHeight : 1;
    cuerpo.scrollTop += e.deltaY * unidad;
  }, { passive: false });
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const b = e.target.closest('[data-prev],[data-next],[data-ir],a[href^="#"]');
    if (!b) return;
    const i = b.hasAttribute('data-prev') ? comienzo - cantidad : b.hasAttribute('data-next') ? comienzo + cantidad : porId((b.dataset.ir || b.hash || '').slice(1));
    if (i < 0 || i >= N) return;
    e.preventDefault(); ir(i);
  });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('input:not([type=checkbox]),textarea,select,.adhesivo,.lienzo.ampliado') || getSelection()?.toString()) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); ir(comienzo + cantidad * (e.key === 'ArrowRight' ? 1 : -1)); }
  });
  // En pantallas táctiles, deslizar de lado pasa la página. Queda fuera lo que se desplaza por dentro: código, tablas y diagramas.
  let toque = null;
  libro.addEventListener('touchstart', e => {
    const t = e.touches[0];
    const libre = e.touches.length === 1 && libro.dataset.modo === 'leer' && !e.target.closest('.adhesivo,.pestanas-personales,.lienzo.ampliado,.tabla,pre,input,select,textarea');
    toque = libre ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  libro.addEventListener('touchcancel', () => { toque = null; });
  libro.addEventListener('touchend', e => {
    if (!toque) return;
    const dx = e.changedTouches[0].clientX - toque.x, dy = e.changedTouches[0].clientY - toque.y;
    toque = null;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.6 || getSelection()?.toString()) return;
    ir(comienzo + cantidad * (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
