/* Descargas del catálogo. El servidor local crea el archivo si falta o si el documento cambió. */
(() => {
  const estado = document.querySelector('.estado-catalogo');
  const decir = (texto, error = false) => { estado.textContent = texto; estado.classList.toggle('error', error); };
  document.querySelector('.fichas').addEventListener('click', async e => {
    const a = e.target.closest('.descargas a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    // Al abrir index.html sin servidor solo se pueden descargar los archivos ya exportados.
    if (location.protocol === 'file:') {
      if (!a.dataset.falta) return;
      e.preventDefault();
      const slug = a.getAttribute('href').split('/')[1];
      decir('Este archivo todavía no se ha creado. Ejecuta «node _motor/exportar.mjs ' + slug + ' ' + a.dataset.falta + '» o abre el catálogo con «node _motor/servir.mjs».');
      return;
    }
    e.preventDefault();
    if (a.getAttribute('aria-busy') === 'true') return;
    a.setAttribute('aria-busy', 'true');
    decir('Preparando ' + a.dataset.formato + '…' + (a.dataset.formato === 'PDF' ? ' La primera vez puede tardar cerca de un minuto.' : ''));
    try {
      const r = await fetch(a.href);
      if (!r.ok) throw new Error(await r.text());
      const url = URL.createObjectURL(await r.blob());
      const enlace = document.createElement('a');
      enlace.href = url; enlace.download = decodeURIComponent(a.pathname.split('/').pop()); enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      const avisos = JSON.parse(decodeURIComponent(r.headers.get('X-Folia-Avisos') || '%5B%5D'));
      decir(avisos.length ? a.dataset.formato + ' descargado con avisos:\n' + avisos.join('\n') : a.dataset.formato + ' descargado.');
    } catch (error) {
      decir(error instanceof TypeError ? 'El servidor local no responde. Vuelve a iniciarlo con «node _motor/servir.mjs».' : error.message, true);
    } finally { a.removeAttribute('aria-busy'); }
  });
})();
