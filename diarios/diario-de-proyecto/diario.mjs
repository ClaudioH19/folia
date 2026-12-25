import { d } from '../../_motor/bloques.mjs';

export default {
  slug: 'diario-de-proyecto',
  marca: 'Folia',
  titulo: 'Cómo leer, escribir y convertir documentos',
  emblema: 'libro',
  descripcion: 'Abre un documento, escribe uno nuevo, cámbialo de formato o entrégalo en PDF, Word o LaTeX.',
  portada: {
    sup: 'Documentación de proyectos',
    lead: 'Cada documento se escribe una sola vez, como diario, en LaTeX o en Word. Después puedes leerlo en el navegador, entregarlo en otro formato o seguir escribiéndolo en otro. Elige tu caso en la <a href="#rutas">guía de consulta</a>.',
  },
  situaciones: [
    { cap: 'abrir-documento', t: 'Quiero leer un documento de la colección', d: 'Abre el catálogo y elige el documento por su título.' },
    { cap: 'crear-documento', t: 'Tengo un proyecto sin documentar', d: 'Crea un diario, un documento LaTeX o uno de Word a partir de su plantilla.' },
    { cap: 'importar-documento', t: 'Ya tengo el documento en Word, LaTeX o Markdown', d: 'Incorpóralo a la colección sin volver a escribirlo.' },
    { cap: 'exportar-documento', t: 'Me piden el documento en PDF, Word o LaTeX', d: 'Crea una copia para entregar. La fuente no cambia.' },
    { cap: 'convertir-documento', t: 'Quiero seguir escribiendo en otro formato', d: 'Cambia la fuente de diario a LaTeX o Word, o de vuelta a diario.' },
    { cap: 'actualizar-documento', t: 'Un paso ya no coincide con el proyecto', d: 'Corrige la fuente y vuelve a generar la lectura.' },
    { cap: 'cambiar-colores', t: 'Quiero otros colores en la lectura o en las descargas', d: 'Elige una paleta o ajusta un color desde el catálogo.' },
  ],
  capitulos: [
    d.pasos({
      id: 'abrir-documento', posit: 'Leer', etiqueta: 'Lectura', titulo: 'Abre un documento del catálogo',
      antes: [d.p('Necesitas Node.js 18 o posterior y una terminal abierta en la carpeta que contiene <code>_motor</code>.')],
      pasos: [
        {
          titulo: 'Inicia el catálogo', donde: 'equipo',
          resumen: 'Ejecuta el comando, deja abierta la terminal y abre la dirección que imprime.',
          cmds: [{ t: 'Desde la colección', c: 'node _motor/servir.mjs' }],
          puntos: ['Si el puerto 4317 está ocupado, añade otro: <code>node _motor/servir.mjs 4318</code>.'],
          aviso: { tipo: 'info', texto: 'También puedes abrir <code>index.html</code> sin servidor. En ese caso solo se descargan los archivos que ya hayas exportado.' },
        },
        {
          titulo: 'Abre el documento por su título', donde: 'equipo',
          resumen: 'El título abre la lectura en el navegador. Los botones PDF, Word y LaTeX descargan una copia.',
          puntos: ['Pasa las páginas con los botones o con las flechas del teclado.', '<strong>Destacar</strong> marca texto y <strong>Pósit</strong> pega una nota tuya sobre la página.'],
        },
      ],
      final: 'Documento abierto', finalTexto: 'El icono de carpeta te devuelve al catálogo.',
    }),
    d.pasos({
      id: 'crear-documento', posit: 'Crear', etiqueta: 'Primera edición', titulo: 'Crea un documento nuevo',
      bajada: 'Elige el formato en que te resulte más cómodo escribir. Podrás cambiarlo después.',
      antes: [
        d.tabla({ cab: ['Si prefieres…', 'Usa'], filas: [
          ['Una guía por pasos para leer en pantalla, con diagramas escritos como texto', 'Diario'],
          ['Un documento formal, con ecuaciones y bibliografía', 'LaTeX'],
          ['Escribir con otras personas en un procesador de texto', 'Word'],
        ] }),
        d.p('El ejemplo usa <code>huerto</code> como nombre de la carpeta. Elige uno en minúsculas y con guiones entre palabras.'),
      ],
      pasos: [
        {
          titulo: 'Crea el documento desde la plantilla', donde: 'equipo',
          resumen: 'Ejecuta uno de estos comandos. La consola imprime la ruta del archivo que vas a editar.',
          cmds: [
            { t: 'Diario', c: 'node .agents/skills/diario-de-proyecto/scripts/nuevo.mjs . huerto' },
            { t: 'Documento LaTeX', c: 'node .agents/skills/diario-de-proyecto/scripts/nuevo.mjs . huerto --como=latex' },
            { t: 'Documento Word', c: 'node .agents/skills/diario-de-proyecto/scripts/nuevo.mjs . huerto --como=word' },
          ],
        },
        {
          titulo: 'Sustituye el texto de ejemplo', donde: 'equipo',
          resumen: 'Edita el archivo que indicó la consola y borra las secciones que no necesites.',
          puntos: [
            'En LaTeX y Word, cada título de primer nivel será un capítulo y cada título de segundo nivel, una hoja.',
            'En Word, usa los estilos de la plantilla: <strong>Aviso</strong>, <strong>Precaución</strong>, <strong>Alerta</strong>, <strong>Contexto</strong> y <strong>Comprobación</strong>. Así cada recuadro conserva su función al convertir.',
            'Si lo escribe un agente, abre Codex o Claude Code en el proyecto de origen, invoca la skill <code>diario-de-proyecto</code> e indica la ruta de esta colección.',
          ],
        },
        {
          titulo: 'Genera la lectura', donde: 'equipo',
          resumen: 'El motor crea la versión para el navegador y añade el documento al catálogo.',
          cmds: [{ t: 'Desde la colección', c: 'node _motor/construir.mjs huerto' }],
        },
      ],
      final: 'Documento en el catálogo', finalTexto: 'Ábrelo desde el catálogo y recorre una de sus rutas para comprobarlo.',
    }),
    d.pasos({
      id: 'importar-documento', posit: 'Importar', etiqueta: 'Material existente', titulo: 'Incorpora un documento que ya existe',
      antes: [d.p('Se admiten archivos <code>.docx</code>, <code>.tex</code> y <code>.md</code>. Necesitas <a href="https://pandoc.org/installing.html">Pandoc</a>. El archivo original no se modifica.')],
      pasos: [
        {
          titulo: 'Importa el archivo', donde: 'equipo',
          resumen: 'Indica el archivo y el nombre que tendrá en la colección. Con <code>--como</code> eliges el formato en que seguirás escribiendo.',
          cmds: [
            { t: 'Como diario', c: 'node _motor/importar.mjs "C:/ruta/informe.docx" informe' },
            { t: 'Conservando LaTeX', c: 'node _motor/importar.mjs "C:/ruta/articulo.tex" articulo --como=latex' },
          ],
        },
        {
          titulo: 'Revisa los avisos', donde: 'equipo',
          resumen: 'La consola enumera lo que no tiene equivalente, como un dibujo de TikZ o una celda combinada. Resuélvelo en la fuente nueva.',
          puntos: ['Compara también las tablas y las figuras con el original antes de darlo por reemplazado.'],
        },
      ],
      final: 'Documento incorporado', finalTexto: 'La importación genera también la lectura y lo añade al catálogo.',
    }),
    d.pasos({
      id: 'exportar-documento', posit: 'Exportar', etiqueta: 'Entrega', titulo: 'Entrega un documento en PDF, Word o LaTeX',
      antes: [
        d.p('Desde el catálogo basta con pulsar <strong>PDF</strong>, <strong>Word</strong> o <strong>LaTeX</strong>. Usa la terminal si quieres crear varias entregas a la vez.'),
        d.tabla({ cab: ['Para obtener', 'Necesitas'], filas: [
          ['Word y LaTeX', 'Pandoc'],
          ['PDF', 'Pandoc y una distribución LaTeX (TeX Live o MiKTeX)'],
          ['Documentos con diagramas', 'Además, Edge, Chrome o Chromium'],
        ] }),
      ],
      pasos: [
        {
          titulo: 'Crea las entregas', donde: 'equipo',
          resumen: 'Los archivos quedan en <code>diarios/&lt;slug&gt;/exportado/</code>. Un PDF tarda cerca de medio minuto.',
          cmds: [{ t: 'Un formato', c: 'node _motor/exportar.mjs huerto pdf' }, { t: 'Los tres formatos', c: 'node _motor/exportar.mjs huerto todo' }],
          puntos: ['LaTeX se entrega en un ZIP con las figuras, la clase <code>folia.cls</code> y sus colores. Puedes subirlo a Overleaf y compilarlo con LuaLaTeX.'],
        },
        {
          titulo: 'Revisa el archivo antes de enviarlo', donde: 'equipo',
          resumen: 'Ábrelo y comprueba la portada, una tabla y una figura.',
          puntos: ['En Word, sitúate en el índice y pulsa F9 para añadir los números de página.'],
        },
      ],
      final: 'Entrega lista', finalTexto: 'Sigue editando la fuente. Las entregas se vuelven a crear cuando cambia.',
    }),
    d.pasos({
      id: 'convertir-documento', posit: 'Convertir', etiqueta: 'Cambio de formato', titulo: 'Cambia el formato en que escribes',
      bajada: 'Convertir cambia la fuente del documento. Para entregar una copia, <a href="#exportar-documento">expórtalo</a>.',
      pasos: [
        {
          titulo: 'Convierte la fuente', donde: 'equipo',
          resumen: 'Indica el documento y el formato nuevo. La versión anterior se guarda en <code>diarios/&lt;slug&gt;/anteriores/</code>.',
          cmds: [
            { t: 'De diario a LaTeX', c: 'node _motor/convertir.mjs huerto latex' },
            { t: 'A Word', c: 'node _motor/convertir.mjs huerto word' },
            { t: 'De vuelta a diario', c: 'node _motor/convertir.mjs huerto diario' },
          ],
        },
        {
          titulo: 'Sigue editando el archivo nuevo', donde: 'equipo',
          resumen: 'La consola indica qué archivo editar. Cuando lo cambies, <a href="#actualizar-documento">vuelve a generar la lectura</a>.',
          aviso: { tipo: 'ojo', texto: 'Mantén una sola fuente por carpeta. Si dejas a la vez <code>diario.mjs</code> y <code>documento.docx</code>, el motor se detiene para no elegir por ti.' },
        },
      ],
      final: 'Formato cambiado',
      resumenFinal: ['Para saber qué se conserva en cada formato, consulta <a href="#equivalencias">las equivalencias</a>.', 'Para deshacer el cambio, devuelve a la carpeta del documento los archivos guardados en <code>anteriores/</code> y retira la fuente nueva.'],
    }),
    d.pasos({
      id: 'actualizar-documento', posit: 'Actualizar', etiqueta: 'Nueva edición', titulo: 'Actualiza un documento',
      antes: [d.p('Ten a mano la fuente vigente del proyecto: el manual, el código o la configuración que cambió.')],
      pasos: [
        {
          titulo: 'Corrige la fuente', donde: 'equipo',
          resumen: 'Edita <code>diario.mjs</code>, <code>documento.tex</code> o <code>documento.docx</code> en <code>diarios/&lt;slug&gt;/</code>.',
          puntos: ['En un diario, conserva el <code>id</code> del capítulo para que sigan funcionando los enlaces y las anotaciones.', 'Si recibiste un Word corregido por otra persona, incorpóralo con <code>node _motor/importar.mjs &lt;archivo&gt; &lt;slug&gt; --reemplazar</code>. Conserva el formato que ya tenía el documento.'],
        },
        {
          titulo: 'Vuelve a generar la lectura', donde: 'equipo',
          resumen: 'Construye el documento y recorre la parte que cambiaste.',
          cmds: [{ t: 'Desde la colección', c: 'node _motor/construir.mjs huerto' }],
        },
      ],
      final: 'Edición al día', finalTexto: 'La próxima descarga en PDF, Word o LaTeX ya incluirá el cambio.',
    }),
    d.pasos({
      id: 'cambiar-colores', posit: 'Colores', etiqueta: 'Aspecto', titulo: 'Cambia los colores de tus documentos',
      bajada: 'Una sola paleta da color a la lectura, a los diagramas y a las copias en PDF, Word y LaTeX.',
      antes: [d.p('Ten abierto el catálogo con el servidor local. Si aún no lo está, <a href="#abrir-documento-2">inícialo</a>.')],
      pasos: [
        {
          titulo: 'Elige una paleta', donde: 'equipo',
          resumen: 'Pulsa <strong>Colores</strong> en el catálogo y elige una. La página te muestra el resultado antes de guardarlo.',
          puntos: ['Para cambiar un solo color, pulsa su muestra en <strong>Ajustar un color</strong>. El conjunto se guarda aparte, como <strong>Mis colores</strong>.', 'Los tonos de las líneas, las notas y los recuadros se calculan a partir de los que elijas.'],
        },
        {
          titulo: 'Decide el color de la hoja en las descargas', donde: 'equipo',
          resumen: 'Deja marcada la casilla si quieres que el PDF y el Word tengan el mismo papel que la lectura. Desmárcala si vas a imprimir: la hoja sale blanca y los textos conservan su color.',
        },
        {
          titulo: 'Guarda y descarga de nuevo', donde: 'equipo',
          resumen: 'Pulsa <strong>Guardar colores</strong> y descarga el documento. El catálogo vuelve a crear la copia con la paleta nueva.',
          puntos: ['Si un texto queda poco legible sobre la hoja, el catálogo te avisa y dice cuál.', 'Un documento escrito en Word se entrega tal como está, con sus propios colores.'],
        },
      ],
      final: 'Colores aplicados', finalTexto: 'Los documentos abiertos toman los colores al recargar la página.',
      resumenFinal: ['Sin servidor, ejecuta <code>node _motor/paleta.mjs</code> para ver las paletas y repite la orden con el nombre de una, como <code>node _motor/paleta.mjs bosque</code>. Después actualiza las descargas con <code>node _motor/exportar.mjs todos</code>.', 'En el ZIP de LaTeX, los colores están en <code>folia-colores.tex</code>.'],
    }),
    d.capitulo({
      id: 'equivalencias', posit: 'Equivalencias', etiqueta: 'Consulta', titulo: 'Qué se conserva en cada formato',
      hojas: [
        d.hoja({ titulo: 'De una fuente a cualquier formato', bloques: [
          d.diagrama({
            alt: 'Diario, LaTeX, Word y Markdown entran al convertidor, que produce la lectura en el navegador, PDF, Word y LaTeX.',
            pie: 'Todos los formatos pasan por la misma estructura, así que cualquiera puede convertirse en otro.',
            nodos: [
              { id: 'd', c: 0, f: 0, t: 'Diario', ls: ['diario.mjs'] },
              { id: 'l', c: 0, f: 1, t: 'LaTeX', ls: ['documento.tex'] },
              { id: 'w', c: 0, f: 2, t: 'Word', ls: ['documento.docx'] },
              { id: 'x', c: 1, f: 1, t: 'Convertidor', ls: ['estructura común'] },
              { id: 'n', c: 2, f: 0, t: 'Navegador', ls: ['manual.html'] },
              { id: 'p', c: 2, f: 1, t: 'PDF' },
              { id: 'e', c: 2, f: 2, t: 'Word y LaTeX' },
            ],
            enlaces: [{ de: 'd', a: 'x' }, { de: 'l', a: 'x' }, { de: 'w', a: 'x' }, { de: 'x', a: 'n' }, { de: 'x', a: 'p' }, { de: 'x', a: 'e' }],
          }),
        ] }),
        d.hoja({ titulo: 'Cómo se escribe cada elemento', bloques: [
          d.tabla({ cab: ['Elemento', 'Diario', 'LaTeX', 'Word'], filas: [
            ['Capítulo', '<code>d.capitulo</code>', '<code>\\section</code>', 'Título 1'],
            ['Hoja', '<code>d.hoja</code>', '<code>\\subsection</code>', 'Título 2'],
            ['Paso', '<code>d.pasos</code>', '<code>\\subsection</code> y <code>contexto</code>', 'Título 2 y Contexto'],
            ['Aviso', '<code>d.aviso</code> info', '<code>aviso</code>', 'Aviso'],
            ['Precaución', '<code>d.aviso</code> ojo', '<code>precaucion</code>', 'Precaución'],
            ['Alerta', '<code>d.aviso</code> alerta', '<code>alerta</code>', 'Alerta'],
            ['Casillas', '<code>d.checklist</code>', '<code>comprobacion</code>', 'Comprobación'],
            ['Fórmula', '<code>d.formula</code>', '<code>equation</code>', 'Ecuación'],
          ] }),
        ] }),
        d.hoja({ titulo: 'Qué cambia al convertir', bloques: [
          d.lista([
            '<strong>Diagramas.</strong> Viajan como figuras y vuelven editables al diario, mientras nadie sustituya la imagen.',
            '<strong>Tarjetas de datos y archivos.</strong> Pasan a tabla y lista. Al volver al diario siguen así, sin sus iconos.',
            '<strong>Dos columnas.</strong> Un documento no las guarda: la hoja vuelve con una.',
            '<strong>Dibujos de TikZ.</strong> Se conservan mientras la fuente sea LaTeX. Hacia otros formatos se omiten con un aviso.',
            '<strong>Destacados y pósits.</strong> Son personales y no se exportan.',
          ]),
        ] }),
      ],
    }),
  ],
};
