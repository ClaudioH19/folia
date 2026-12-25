"""Empaqueta los recursos genéricos de la skill, sin los documentos de esta colección.

Rehace assets/base de la skill desde el motor actual y crea diario-de-proyecto.zip en la raíz.
"""
from pathlib import Path
from shutil import copy2, rmtree
from tempfile import NamedTemporaryFile
from zipfile import ZipFile, ZIP_DEFLATED

raiz = Path(__file__).resolve().parents[1]
nombre = "diario-de-proyecto"
skill = raiz / ".agents" / "skills" / nombre
base = skill / "assets" / "base"

# El ejemplo que se abre desde docs/ es la lectura de la guía, con las rutas de esa carpeta.
guia = raiz / "diarios" / nombre / "manual.html"
if not guia.exists():
    raise SystemExit("Falta diarios/diario-de-proyecto/manual.html. Ejecuta antes: node _motor/construir.mjs diario-de-proyecto")
(raiz / "docs" / "ejemplo.html").write_text(guia.read_text(encoding="utf-8").replace("../../", "../"), encoding="utf-8", newline="\n")

recursos = [
    "AGENTS.md", "CLAUDE.md", "README.md", ".gitignore", ".graphifyignore", ".obsidian/app.json", "notas/Indice.md",
    "docs/ejemplo.html", "docs/lectura.webp", "docs/documento.webp",
]
for patron in ("_motor/*.mjs", "_motor/*.py", "_motor/*.md", "_motor/estilos/*", "_motor/plantilla/**/*", "assets/*.css", "assets/*.js"):
    recursos += sorted(r.relative_to(raiz).as_posix() for r in raiz.glob(patron) if r.is_file())

if base.exists():
    rmtree(base)  # es una copia generada: así no quedan archivos de versiones anteriores
for recurso in recursos:
    destino = base / recurso
    destino.parent.mkdir(parents=True, exist_ok=True)
    copy2(raiz / recurso, destino)

archivos = ["SKILL.md", "scripts/nuevo.mjs", "scripts/instalar.mjs", *("assets/base/" + r for r in recursos)]
salida = raiz / (nombre + ".zip")
with NamedTemporaryFile(dir=raiz, delete=False, suffix=".tmp") as archivo:
    temporal = Path(archivo.name)
try:
    with ZipFile(temporal, "w", compression=ZIP_DEFLATED) as paquete:
        for ruta in archivos:
            paquete.write(skill / ruta, nombre + "/" + ruta)
    temporal.replace(salida)
finally:
    temporal.unlink(missing_ok=True)
print(salida)
