"""PK-PENTECOSTAL · Base de datos (SQLite) de descargas y sugerencias. Solo usa la librería estándar.

    py base.py            actualiza y muestra un resumen en la consola
    py base.py --resumen  muestra el resumen sin conectarse
"""
import csv
import json
import re
import secrets
import sqlite3
import sys
import urllib.error
import urllib.request
from contextlib import closing
from datetime import date, datetime
from pathlib import Path

AQUI = Path(__file__).resolve().parent
DATOS = AQUI / "datos"
CONTACTO = AQUI.parent / "PK-PENTECOSTAL" / "lib" / "contacto.json"
# Copia para la página web: PK-PENTECOSTAL la consulta y así un buzón nuevo llega sin sacar otra versión
CONTACTO_WEB = AQUI.parent / "web" / "descargas" / "contacto.json"
RELEASES = "https://api.github.com/repos/Sebaslw/PK-PENTECOSTAL/releases"
ESTADOS = ("Nueva", "En revisión", "Hecha", "Descartada")
TIPOS = {"mejora": "Mejora", "error": "Algo que falla", "otro": "Otra cosa"}
CLASES = {"instalador": "Instalador Windows", "portable": "Portable Windows", "mac": "Mac",
          "linux": "Linux", "codigo": "Código fuente"}
CAMPOS = ("id", "recibida", "fecha", "tipo", "texto", "nombre", "iglesia", "contacto", "version", "sistema")

ESQUEMA = """
CREATE TABLE IF NOT EXISTS archivos (
  id INTEGER PRIMARY KEY, version TEXT NOT NULL, publicada TEXT NOT NULL, nombre TEXT NOT NULL,
  clase TEXT NOT NULL, descargas INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS historial (
  dia TEXT NOT NULL, clase TEXT NOT NULL, total INTEGER NOT NULL, PRIMARY KEY (dia, clase));
CREATE TABLE IF NOT EXISTS sugerencias (
  id TEXT PRIMARY KEY, recibida TEXT, fecha TEXT, tipo TEXT, texto TEXT NOT NULL, nombre TEXT, iglesia TEXT,
  contacto TEXT, version TEXT, sistema TEXT, estado TEXT NOT NULL DEFAULT 'Nueva', nota TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
"""


class ErrorBase(Exception):
    """Error que se le puede mostrar tal cual a la persona."""


def clasificar(nombre):
    """Clase de descarga, o None si es un archivo interno (actualizador, huellas)."""
    n = nombre.lower()
    if n.endswith((".yml", ".blockmap")):
        return None
    if "-mac" in n:
        return "mac"
    if "-linux" in n:
        return "linux"
    if n.endswith(".exe"):
        return "portable" if "portable" in n else "instalador"
    return "codigo" if n.endswith(".zip") else None


def pedir_json(url, cuerpo=None):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    pet = urllib.request.Request(url, data=datos, headers={
        "User-Agent": "PK-PENTECOSTAL", "Accept": "application/json", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(pet, timeout=25) as r:
            texto = r.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        if e.code in (403, 429) and "github" in url:
            raise ErrorBase("GitHub pidió esperar. Intente de nuevo en una hora.") from e
        raise ErrorBase(f"El servidor respondió con el error {e.code}.") from e
    except OSError as e:
        raise ErrorBase("Sin conexión a internet.") from e
    try:
        return json.loads(texto)
    except ValueError as e:
        raise ErrorBase("La respuesta no es la esperada. Revise que el enlace termine en /exec y que el acceso "
                        "sea «Cualquier persona».") from e


class Base:
    def __init__(self, ruta=None):
        self.ruta = Path(ruta) if ruta else DATOS / "pk-pentecostal.db"
        self.ruta.parent.mkdir(parents=True, exist_ok=True)
        with closing(self._con()) as c, c:
            c.executescript(ESQUEMA)

    def _con(self):
        c = sqlite3.connect(self.ruta, timeout=15)
        c.row_factory = sqlite3.Row
        return c

    def _leer(self, sql, *p):
        with closing(self._con()) as c:
            return [dict(f) for f in c.execute(sql, p)]

    # ---------- Ajustes
    def ajuste(self, clave, valor=None):
        if valor is not None:
            with closing(self._con()) as c, c:
                c.execute("INSERT OR REPLACE INTO ajustes VALUES (?, ?)", (clave, valor))
            return valor
        f = self._leer("SELECT valor FROM ajustes WHERE clave = ?", clave)
        return f[0]["valor"] if f else ""

    def clave(self):
        return self.ajuste("clave") or self.ajuste("clave", secrets.token_urlsafe(24))

    def codigo_google(self):
        return (AQUI / "buzon-google.gs").read_text(encoding="utf-8").replace("__CLAVE__", self.clave())

    def configurar(self, url, contacto=CONTACTO, web=CONTACTO_WEB):
        """Prueba el buzón y, si responde, lo guarda aquí, dentro de PK-PENTECOSTAL y en la copia de la página."""
        url = url.strip()
        if not re.fullmatch(r"https://script\.google\.com/\S+/exec", url):
            raise ErrorBase("El enlace debe empezar por https://script.google.com/ y terminar en /exec")
        n = self._bajar_sugerencias(url)
        datos = json.loads(contacto.read_text(encoding="utf-8"))
        datos["buzon"] = url
        texto = json.dumps(datos, indent=2, ensure_ascii=False) + "\n"
        contacto.write_text(texto, encoding="utf-8")
        if web.parent.is_dir():
            web.write_text(texto, encoding="utf-8")
        self.ajuste("buzon", url)
        return n

    # ---------- Actualizar
    def actualizar_descargas(self):
        lista, pagina = [], 1
        while True:
            parte = pedir_json(f"{RELEASES}?per_page=100&page={pagina}")
            lista += parte
            if len(parte) < 100:
                break
            pagina += 1
        self.guardar_descargas(lista)

    def guardar_descargas(self, releases, dia=None):
        filas = [(a["id"], r["tag_name"], r["published_at"][:10], a["name"], clase, a["download_count"])
                 for r in releases if not r.get("draft") for a in r["assets"] if (clase := clasificar(a["name"]))]
        with closing(self._con()) as c, c:
            # Un archivo reemplazado en GitHub vuelve a 0 con otro id: el anterior se conserva y sigue sumando
            c.executemany("INSERT INTO archivos VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET "
                          "nombre=excluded.nombre, clase=excluded.clase, descargas=excluded.descargas", filas)
            c.execute("INSERT OR REPLACE INTO historial SELECT ?, clase, SUM(descargas) FROM archivos GROUP BY clase",
                      (dia or date.today().isoformat(),))
            c.execute("INSERT OR REPLACE INTO ajustes VALUES ('actualizado', ?)",
                      (datetime.now().strftime("%d/%m/%Y %H:%M"),))

    def _bajar_sugerencias(self, url):
        r = pedir_json(url, {"accion": "leer", "clave": self.clave()})
        if not isinstance(r, dict) or not r.get("ok"):
            error = r.get("error") if isinstance(r, dict) else None
            raise ErrorBase(f"El buzón respondió: {error or 'algo inesperado'}")
        return self.guardar_sugerencias(r["sugerencias"])

    def actualizar_sugerencias(self):
        """Devuelve cuántas llegaron nuevas, o None si el buzón no está configurado."""
        url = self.ajuste("buzon")
        return self._bajar_sugerencias(url) if url else None

    def guardar_sugerencias(self, lista):
        filas = [[str(s.get(k) or "") for k in CAMPOS] for s in lista if s.get("id") and s.get("texto")]
        with closing(self._con()) as c, c:
            antes = c.total_changes
            # OR IGNORE: no toca el estado ni la nota de las que ya estaban
            c.executemany(f"INSERT OR IGNORE INTO sugerencias ({','.join(CAMPOS)}) "
                          f"VALUES ({','.join('?' * len(CAMPOS))})", filas)
            return c.total_changes - antes

    # ---------- Consultas
    def totales(self):
        t = dict.fromkeys(CLASES, 0)
        t.update({f["clase"]: f["n"] for f in self._leer("SELECT clase, SUM(descargas) n FROM archivos GROUP BY clase")})
        return t

    def por_version(self):
        orden = {}
        for f in self._leer("SELECT version, publicada, clase, SUM(descargas) n FROM archivos "
                            "GROUP BY version, clase ORDER BY publicada DESC, MAX(id) DESC"):
            v = orden.setdefault(f["version"], {"version": f["version"], "publicada": f["publicada"],
                                                **dict.fromkeys(CLASES, 0), "total": 0})
            v[f["clase"]] += f["n"]
            v["total"] += f["n"]
        return list(orden.values())

    def por_dia(self):
        """Total guardado cada día y cuánto subió desde el día anterior que se revisó."""
        dias = self._leer("SELECT dia, SUM(total) total FROM historial GROUP BY dia ORDER BY dia")
        previo = None
        for d in dias:
            d["nuevas"] = None if previo is None else d["total"] - previo
            previo = d["total"]
        return dias[::-1]

    def sugerencias(self):
        return self._leer("SELECT * FROM sugerencias ORDER BY recibida DESC")

    def marcar(self, ident, estado, nota):
        if estado not in ESTADOS:
            raise ValueError(estado)
        with closing(self._con()) as c, c:
            c.execute("UPDATE sugerencias SET estado = ?, nota = ? WHERE id = ?", (estado, nota, ident))

    def exportar(self, destino):
        def seguro(v):  # Excel ejecutaría como fórmula un texto que empiece por = + - @
            return "'" + v if v[:1] in ("=", "+", "-", "@", "\t", "\r") else v

        filas, columnas = self.sugerencias(), (*CAMPOS, "estado", "nota")
        with open(destino, "w", newline="", encoding="utf-8-sig") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(columnas)
            w.writerows([seguro(s[k] or "") for k in columnas] for s in filas)
        return len(filas)


def telefono(contacto):
    """Número listo para wa.me, o '' si no parece un teléfono (p. ej. un correo)."""
    if "@" in (contacto or ""):
        return ""
    n = re.sub(r"\D", "", contacto or "")
    if len(n) == 10 and n.startswith("3"):  # celular de Colombia sin indicativo
        return "57" + n
    return n if 10 < len(n) <= 15 else ""


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    b = Base()
    if "--resumen" not in sys.argv:
        try:
            b.actualizar_descargas()
            b.actualizar_sugerencias()
        except ErrorBase as e:
            print("Aviso:", e)
    t = b.totales()
    print(f"\nPK-PENTECOSTAL · {sum(t.values())} descargas en total (revisado: {b.ajuste('actualizado') or 'nunca'})")
    for k, n in t.items():
        print(f"  {CLASES[k]:<20}{n:>6}")
    s = b.sugerencias()
    print(f"\nSugerencias: {len(s)} ({sum(x['estado'] == 'Nueva' for x in s)} nuevas)")
    for x in s:
        print(f"  [{x['estado']}] {(x['recibida'] or '')[:10]} · {x['nombre'] or 'Sin nombre'}: {x['texto']}")
    if not b.ajuste("buzon"):
        print("  El buzón de Google todavía no está configurado.")


if __name__ == "__main__":
    main()
