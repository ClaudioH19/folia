/* Panel «Colores» del catálogo. Elige o ajusta la paleta de la colección con el servidor local abierto. */
(async () => {
  const boton = document.querySelector('[data-colores]'), panel = document.getElementById('colores');
  const estado = document.querySelector('.estado-catalogo'), raiz = document.documentElement.style;
  const ruta = new URL('../paleta', document.currentScript.src);
  if (location.protocol === 'file:') return; // sin servidor, los colores se cambian en paleta.json
  const pedir = async opciones => { const r = await fetch(ruta, opciones); if (!r.ok) throw new Error(await r.text()); return r.json(); };
  let datos, elegida, guardado = ''; // lo ya guardado en esta visita: la hoja de estilos sigue siendo la anterior
  try { datos = await pedir(); } catch { return; }
  boton.hidden = false;

  const crear = (etiqueta, propiedades = {}, ...hijos) => { const e = Object.assign(document.createElement(etiqueta), propiedades); e.append(...hijos); return e; };
  const paletaDe = clave => datos.paletas.find(p => p.clave === clave);
  const ajuste = k => panel.elements['color-' + k];

  function probar() {
    const base = Object.keys(datos.base).map(k => [k, ajuste(k).value]);
    // En una paleta propia, los tonos secundarios se calculan a partir de los elegidos.
    const vars = elegida === datos.propia ? [...base, ...Object.entries(datos.derivados)] : Object.entries(paletaDe(elegida).colores);
    vars.forEach(([k, v]) => raiz.setProperty('--' + k, v));
  }
  function elegir(clave) {
    elegida = clave;
    const p = paletaDe(clave);
    for (const k of Object.keys(datos.base)) ajuste(k).value = p.colores[k];
    probar();
  }
  function dibujar() {
    const paletas = crear('div', { className: 'paletas' }, ...datos.paletas.map(p => {
      const muestra = crear('span', { className: 'muestra', textContent: 'Aa' });
      Object.assign(muestra.style, { background: p.colores.papel, color: p.colores.texto, borderBottomColor: p.colores.acento });
      return crear('label', {}, crear('input', { type: 'radio', name: 'paleta', value: p.clave, checked: p.clave === datos.activa }), muestra, p.nombre);
    }));
    const ajustes = crear('div', { className: 'ajustes' }, ...Object.entries(datos.base).map(([k, nombre]) =>
      crear('label', {}, crear('input', { type: 'color', name: 'color-' + k }), nombre)));
    panel.replaceChildren(
      crear('fieldset', {}, crear('legend', { textContent: 'Paleta' }), paletas),
      crear('fieldset', {}, crear('legend', { textContent: 'Ajustar un color' }), ajustes),
      crear('label', { className: 'opcion' }, crear('input', { type: 'checkbox', name: 'hoja', checked: datos.hojaEnDescargas }), 'Usar el color de la hoja en PDF y Word. Sin marcar, la hoja sale blanca para imprimir.'),
      crear('div', { className: 'btns' }, crear('button', { type: 'submit', className: 'btn principal', textContent: 'Guardar colores' }), crear('button', { type: 'reset', className: 'btn', textContent: 'Cancelar' })),
    );
    elegir(datos.activa);
  }
  function abrir(si) {
    panel.hidden = !si; boton.setAttribute('aria-expanded', si);
    if (si) { dibujar(); panel.querySelector(':checked').focus(); } else { raiz.cssText = guardado; boton.focus(); }
  }
  const decir = (texto, error = false) => { estado.textContent = texto; estado.classList.toggle('error', error); };

  boton.addEventListener('click', () => abrir(panel.hidden));
  panel.addEventListener('reset', e => { e.preventDefault(); abrir(false); });
  panel.addEventListener('input', e => {
    if (e.target.name === 'paleta') elegir(e.target.value);
    else if (e.target.type === 'color') {
      // Un color ajustado no pertenece a la paleta de origen: se guarda aparte, como «Mis colores».
      elegida = datos.propia;
      panel.querySelectorAll('[name=paleta]').forEach(r => { r.checked = r.value === elegida; });
      probar();
    }
  });
  panel.addEventListener('submit', async e => {
    e.preventDefault();
    const cambio = { activa: elegida, hojaEnDescargas: panel.elements.hoja.checked };
    if (elegida === datos.propia) cambio.propia = Object.fromEntries(Object.keys(datos.base).map(k => [k, ajuste(k).value]));
    try {
      const { avisos } = await pedir({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cambio) });
      guardado = raiz.cssText;
      datos = await pedir();
      abrir(false);
      decir(['Colores guardados. Los usan la lectura y las próximas descargas.', ...avisos].join('\n'));
    } catch (error) {
      decir(error instanceof TypeError ? 'El servidor local no responde. Vuelve a iniciarlo con «node _motor/servir.mjs».' : error.message, true);
    }
  });
})();
