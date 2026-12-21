"""PK-PENTECOSTAL · Ventana de la base de datos: descargas y sugerencias. Se abre con ABRIR BASE DE DATOS.bat"""
import ctypes
import queue
import sys
import threading
import tkinter as tk
import webbrowser
from datetime import datetime
from tkinter import filedialog, messagebox, ttk
from urllib.parse import quote

from base import AQUI, CLASES, ESTADOS, TIPOS, Base, ErrorBase, telefono

FONDO, PANEL, CAMPO, LINEA = "#04162e", "#0a2345", "#061a36", "#1a3a66"
TEXTO, SUAVE, AZUL, AZUL_CLARO, ORO = "#eef4fb", "#a9b9cc", "#1868a8", "#3088c0", "#f8b800"
CADA_MS = 10 * 60 * 1000

PASOS = (
    "1.  Pulse «Abrir hoja nueva» y póngale un nombre, por ejemplo «Sugerencias PK».",
    "2.  En esa hoja abra el menú Extensiones → Apps Script y borre lo que aparezca.",
    "3.  Pulse «Copiar código», péguelo allí y guarde con Ctrl+S.",
    "4.  Arriba a la derecha: Implementar → Nueva implementación → (engranaje) Aplicación web.",
    "5.  «Ejecutar como»: Yo.   «Quién tiene acceso»: Cualquier persona.   Pulse Implementar.",
    "6.  Autorice con su cuenta. Si Google avisa que no verificó la app: Configuración avanzada → Ir al proyecto.",
    "7.  Copie la «URL de la aplicación web», péguela aquí abajo y pulse «Guardar y probar».",
)


def fecha_local(iso):
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone().strftime("%d/%m/%Y %H:%M")
    except ValueError:
        return iso


class Programa(tk.Tk):
    def __init__(self, base=None, conectar=True):
        super().__init__()
        self.base = base or Base()
        self.cola = queue.Queue()
        self.ocupado = False
        self.actual = None  # id de la sugerencia abierta
        self.lista = {}
        self.title("PK-PENTECOSTAL · Base de datos")
        # Los tamaños en píxeles siguen la escala de Windows (125 %, 150 %…)
        self.k = max(1.0, self.winfo_fpixels("1i") / 96)
        self.geometry(f"{self.px(1100)}x{self.px(720)}")
        self.minsize(self.px(960), self.px(620))
        self.configure(bg=FONDO)
        try:
            self.iconbitmap(AQUI.parent / "PK-PENTECOSTAL" / "pk-pentecostal.ico")
        except tk.TclError:
            pass
        self._estilo()
        self._armar()
        self.pintar()
        self.after(150, self._revisar_cola)
        if conectar:
            self.after(300, self._cada_rato)

    def px(self, n):
        return round(n * self.k)

    def _estilo(self):
        s = ttk.Style(self)
        s.theme_use("clam")
        s.configure(".", background=FONDO, foreground=TEXTO, fieldbackground=CAMPO, bordercolor=LINEA,
                    lightcolor=LINEA, darkcolor=LINEA, troughcolor=FONDO, insertcolor=TEXTO, font=("Segoe UI", 10))
        s.configure("Panel.TFrame", background=PANEL)
        s.configure("Panel.TLabel", background=PANEL)
        s.configure("Suave.TLabel", foreground=SUAVE)
        s.configure("Titulo.TLabel", font=("Segoe UI Semibold", 17))
        s.configure("Numero.TLabel", background=PANEL, font=("Segoe UI Semibold", 24))
        s.configure("Detalle.TLabel", background=PANEL, foreground=SUAVE)
        s.configure("TButton", background=PANEL, padding=(12, 6))
        s.map("TButton", background=[("disabled", FONDO), ("active", LINEA)], foreground=[("disabled", SUAVE)])
        s.configure("Principal.TButton", background=AZUL)
        s.map("Principal.TButton", background=[("disabled", FONDO), ("active", AZUL_CLARO)])
        s.configure("TNotebook", borderwidth=0)
        s.configure("TNotebook.Tab", background=FONDO, foreground=SUAVE, padding=(16, 8))
        s.map("TNotebook.Tab", background=[("selected", PANEL)], foreground=[("selected", TEXTO)])
        s.configure("Treeview", background=CAMPO, rowheight=self.px(28), borderwidth=0)
        s.configure("Treeview.Heading", background=PANEL, foreground=SUAVE, padding=6, relief="flat")
        s.map("Treeview.Heading", background=[("active", LINEA)])
        s.map("Treeview", background=[("selected", AZUL)], foreground=[("selected", "#ffffff")])
        s.configure("TCombobox", arrowcolor=TEXTO, background=PANEL)
        for w in ("TCombobox", "TEntry"):
            s.map(w, fieldbackground=[("disabled", FONDO), ("readonly", CAMPO)], foreground=[("readonly", TEXTO)],
                  selectbackground=[("readonly", CAMPO)], selectforeground=[("readonly", TEXTO)])
        s.configure("Vertical.TScrollbar", background=LINEA, arrowcolor=SUAVE)
        s.map("Vertical.TScrollbar", background=[("disabled", FONDO), ("active", AZUL_CLARO)])
        for k, v in (("background", CAMPO), ("foreground", TEXTO), ("selectBackground", AZUL)):
            self.option_add(f"*TCombobox*Listbox.{k}", v)

    def _tabla(self, padre, columnas, alto=10):
        marco = ttk.Frame(padre)
        t = ttk.Treeview(marco, columns=[c[0] for c in columnas], show="headings", height=alto, selectmode="browse")
        for ident, titulo, ancho, lado in columnas:
            t.heading(ident, text=titulo, anchor=lado)
            t.column(ident, width=self.px(ancho), anchor=lado, stretch=lado == "w")
        barra = ttk.Scrollbar(marco, command=t.yview)
        t.configure(yscrollcommand=barra.set)
        barra.pack(side="right", fill="y")
        t.pack(side="left", fill="both", expand=True)
        return marco, t

    def _armar(self):
        arriba = ttk.Frame(self, padding=(18, 14, 18, 8))
        arriba.pack(fill="x")
        ttk.Label(arriba, text="PK-PENTECOSTAL", style="Titulo.TLabel").pack(side="left")
        self.btn_act = ttk.Button(arriba, text="Actualizar ahora", style="Principal.TButton", command=self.actualizar)
        self.btn_act.pack(side="right")
        self.lbl_estado = ttk.Label(arriba, style="Suave.TLabel")
        self.lbl_estado.pack(side="right", padx=14)

        self.libro = ttk.Notebook(self)
        self.libro.pack(fill="both", expand=True, padx=18, pady=(4, 18))
        self._armar_descargas()
        self._armar_sugerencias()
        self._armar_buzon()

    def _armar_descargas(self):
        p = ttk.Frame(self.libro, padding=(0, 14, 0, 0))
        self.libro.add(p, text="Descargas")
        fila = ttk.Frame(p)
        fila.pack(fill="x", pady=(0, 14))
        self.numeros = {}
        for i, (k, titulo) in enumerate({"total": "Total de descargas", **CLASES}.items()):
            fila.columnconfigure(i, weight=1, uniform="n")
            c = ttk.Frame(fila, style="Panel.TFrame", padding=(14, 10))
            c.grid(row=0, column=i, sticky="nsew", padx=(0 if i == 0 else 8, 0))
            self.numeros[k] = ttk.Label(c, text="0", style="Numero.TLabel", foreground=ORO if k == "total" else TEXTO)
            self.numeros[k].pack(anchor="w")
            ttk.Label(c, text=titulo, style="Detalle.TLabel").pack(anchor="w")

        ttk.Label(p, style="Suave.TLabel", text="Los números salen de GitHub. Son descargas, no personas: una "
                  "actualización automática puede contar como otra descarga.").pack(side="bottom", anchor="w", pady=(10, 0))
        abajo = ttk.Frame(p)
        abajo.pack(fill="both", expand=True)
        der = ttk.Frame(abajo)
        der.pack(side="right", fill="both", padx=(14, 0))
        ttk.Label(der, text="Historial por día revisado").pack(anchor="w", pady=(0, 6))
        m, self.t_dia = self._tabla(der, [("dia", "Día", 110, "w"), ("nuevas", "Nuevas", 80, "e"), ("total", "Total", 80, "e")])
        m.pack(fill="both", expand=True)
        izq = ttk.Frame(abajo)
        izq.pack(side="left", fill="both", expand=True)
        ttk.Label(izq, text="Por actualización publicada").pack(anchor="w", pady=(0, 6))
        m, self.t_ver = self._tabla(izq, [
            ("version", "Versión", 80, "w"), ("publicada", "Publicada", 95, "w"), ("instalador", "Instalador", 85, "e"),
            ("portable", "Portable", 80, "e"), ("mac", "Mac", 55, "e"), ("linux", "Linux", 60, "e"),
            ("codigo", "Código", 70, "e"), ("total", "Total", 65, "e")])
        m.pack(fill="both", expand=True)

    def _armar_sugerencias(self):
        p = ttk.Frame(self.libro, padding=(0, 14, 0, 0))
        self.libro.add(p, text="Sugerencias")
        fila = ttk.Frame(p)
        fila.pack(fill="x", pady=(0, 10))
        ttk.Label(fila, text="Mostrar").pack(side="left")
        self.filtro = ttk.Combobox(fila, values=("Todas", *ESTADOS), state="readonly", width=14)
        self.filtro.set("Todas")
        self.filtro.pack(side="left", padx=8)
        self.filtro.bind("<<ComboboxSelected>>", lambda _: self.pintar_sugerencias())
        self.lbl_cuantas = ttk.Label(fila, style="Suave.TLabel")
        self.lbl_cuantas.pack(side="left", padx=6)
        ttk.Button(fila, text="Exportar a Excel (CSV)", command=self.exportar).pack(side="right")

        det = ttk.Frame(p, style="Panel.TFrame", padding=14)
        det.pack(side="bottom", fill="x", pady=(12, 0))
        self.lbl_quien = ttk.Label(det, style="Panel.TLabel")
        self.lbl_quien.pack(anchor="w")
        self.txt = tk.Text(det, height=6, wrap="word", bg=CAMPO, fg=TEXTO, relief="flat", padx=10, pady=8,
                           font=("Segoe UI", 11), state="disabled", highlightthickness=0)
        self.txt.pack(fill="x", pady=8)
        f = ttk.Frame(det, style="Panel.TFrame")
        f.pack(fill="x")
        ttk.Label(f, text="Estado", style="Panel.TLabel").pack(side="left")
        self.estado = ttk.Combobox(f, values=ESTADOS, state="readonly", width=12)
        self.estado.pack(side="left", padx=(6, 14))
        ttk.Label(f, text="Mi nota", style="Panel.TLabel").pack(side="left")
        self.btn_resp = ttk.Button(f, text="Responder por WhatsApp", command=self.responder)
        self.btn_resp.pack(side="right", padx=(8, 0))
        self.btn_guardar = ttk.Button(f, text="Guardar", style="Principal.TButton", command=self.guardar)
        self.btn_guardar.pack(side="right")
        self.nota = ttk.Entry(f)
        self.nota.pack(side="left", fill="x", expand=True, padx=(6, 14))

        m, self.t_sug = self._tabla(p, [
            ("fecha", "Fecha", 125, "w"), ("tipo", "Tipo", 105, "w"), ("texto", "Sugerencia", 430, "w"),
            ("nombre", "Nombre", 130, "w"), ("iglesia", "Iglesia", 130, "w"), ("estado", "Estado", 90, "w")], alto=6)
        m.pack(fill="both", expand=True)
        self.t_sug.tag_configure("Nueva", foreground=ORO)
        self.t_sug.bind("<<TreeviewSelect>>", lambda _: self.elegir())

    def _armar_buzon(self):
        p = ttk.Frame(self.libro, padding=(4, 18, 4, 0))
        self.libro.add(p, text="Configurar buzón")
        ttk.Label(p, text="Conectar las sugerencias (se hace una sola vez)", font=("Segoe UI Semibold", 13)).pack(anchor="w", pady=(0, 10))
        for paso in PASOS:
            ttk.Label(p, text=paso).pack(anchor="w", pady=4)
        f = ttk.Frame(p)
        f.pack(anchor="w", pady=14)
        ttk.Button(f, text="Abrir hoja nueva", command=lambda: webbrowser.open("https://sheets.new")).pack(side="left")
        ttk.Button(f, text="Copiar código", command=self.copiar).pack(side="left", padx=8)
        f = ttk.Frame(p)
        f.pack(fill="x")
        self.btn_url = ttk.Button(f, text="Guardar y probar", style="Principal.TButton", command=self.configurar)
        self.btn_url.pack(side="right", padx=(8, 0))
        self.url = ttk.Entry(f)
        self.url.insert(0, self.base.ajuste("buzon"))
        self.url.pack(side="left", fill="x", expand=True)
        self.lbl_buzon = ttk.Label(p, style="Suave.TLabel", wraplength=self.px(900))
        self.lbl_buzon.pack(anchor="w", pady=12)

    # ---------- Trabajo en segundo plano (la ventana no se congela)
    def _tarea(self, hacer, al_terminar):
        if self.ocupado:
            return False
        self.ocupado = True
        for b in (self.btn_act, self.btn_url):
            b.state(["disabled"])

        def correr():
            try:
                r = (hacer(), None)
            except ErrorBase as e:
                r = (None, str(e))
            except Exception as e:  # se muestra en la ventana en vez de perderse
                r = (None, f"Error inesperado: {e}")
            self.cola.put((al_terminar, r))
        threading.Thread(target=correr, daemon=True).start()
        return True

    def _revisar_cola(self):
        try:
            while True:
                fin, (valor, error) = self.cola.get_nowait()
                self.ocupado = False
                for b in (self.btn_act, self.btn_url):
                    b.state(["!disabled"])
                fin(valor, error)
        except queue.Empty:
            pass
        self.after(150, self._revisar_cola)

    def _cada_rato(self):
        self.actualizar()
        self.after(CADA_MS, self._cada_rato)

    def actualizar(self):
        def hacer():
            avisos, nuevas = [], None
            try:
                self.base.actualizar_descargas()
            except ErrorBase as e:
                avisos.append(f"Descargas: {e}")
            try:
                nuevas = self.base.actualizar_sugerencias()
            except ErrorBase as e:
                avisos.append(f"Sugerencias: {e}")
            return avisos, nuevas

        def fin(valor, error):
            avisos, nuevas = valor or ([error], None)
            self.pintar()
            if avisos:
                self.lbl_estado.configure(text="  ".join(avisos))
            elif nuevas:
                self.lbl_estado.configure(text=f"Sugerencias nuevas: {nuevas}")
        if self._tarea(hacer, fin):
            self.lbl_estado.configure(text="Actualizando…")

    # ---------- Dibujar
    def pintar(self):
        t = self.base.totales()
        for k, lbl in self.numeros.items():
            lbl.configure(text=sum(t.values()) if k == "total" else t[k])
        self.t_ver.delete(*self.t_ver.get_children())
        for v in self.base.por_version():
            self.t_ver.insert("", "end", values=[v[c] for c in self.t_ver["columns"]])
        self.t_dia.delete(*self.t_dia.get_children())
        for d in self.base.por_dia():
            self.t_dia.insert("", "end", values=(d["dia"], "—" if d["nuevas"] is None else f"{d['nuevas']:+d}", d["total"]))
        cuando = self.base.ajuste("actualizado")
        self.lbl_estado.configure(text=f"Descargas revisadas: {cuando}" if cuando else "Sin datos todavía")
        self.lbl_buzon.configure(text="Buzón conectado. Las sugerencias se revisan cada 10 minutos." if self.base.ajuste("buzon")
                                 else "Buzón sin configurar. Mientras tanto, PK-PENTECOSTAL ofrece enviar la sugerencia por WhatsApp.")
        self.pintar_sugerencias()

    def pintar_sugerencias(self):
        todas = self.base.sugerencias()
        f = self.filtro.get()
        self.lista = {s["id"]: s for s in todas if f in ("Todas", s["estado"])}
        nuevas = sum(s["estado"] == "Nueva" for s in todas)
        self.libro.tab(1, text=f"Sugerencias ({nuevas})" if nuevas else "Sugerencias")
        self.lbl_cuantas.configure(text=f"{len(self.lista)} de {len(todas)}")
        self.t_sug.delete(*self.t_sug.get_children())
        for s in self.lista.values():
            self.t_sug.insert("", "end", iid=s["id"], tags=(s["estado"],), values=(
                fecha_local(s["recibida"]), TIPOS.get(s["tipo"], s["tipo"]), " ".join(s["texto"].split()),
                s["nombre"], s["iglesia"], s["estado"]))
        # Al refrescar solo no se pierde lo que se esté escribiendo en la sugerencia abierta
        if self.actual in self.lista:
            self.t_sug.selection_set(self.actual)
        else:
            self._mostrar(None)

    def elegir(self):
        sel = self.t_sug.selection()
        if sel and sel[0] != self.actual:
            self._mostrar(self.lista[sel[0]])

    def _mostrar(self, s):
        self.actual = s["id"] if s else None
        controles = (self.btn_guardar, self.btn_resp, self.estado, self.nota)
        for w in controles:
            w.state(["!disabled"])  # un campo deshabilitado no deja cambiar su contenido
        self.nota.delete(0, "end")
        self.estado.set(s["estado"] if s else "")
        self.txt.configure(state="normal")
        self.txt.delete("1.0", "end")
        if s:
            self.txt.insert("1.0", s["texto"])
            self.nota.insert(0, s["nota"])
            quien = [s["nombre"] or "Sin nombre", s["iglesia"], s["contacto"], f"versión {s['version']}", s["sistema"]]
            self.lbl_quien.configure(text="  ·  ".join(x for x in quien if x))
        else:
            self.lbl_quien.configure(text="Elija una sugerencia de la lista" if self.lista else "Todavía no hay sugerencias aquí")
        self.txt.configure(state="disabled")
        for w in controles:
            if not s or (w is self.btn_resp and not telefono(s["contacto"])):
                w.state(["disabled"])

    # ---------- Acciones
    def guardar(self):
        self.base.marcar(self.actual, self.estado.get(), self.nota.get().strip())
        self.pintar_sugerencias()

    def responder(self):
        s = self.lista[self.actual]
        texto = f"Hola {s['nombre']}".strip() + ", soy Sebastián, de PK-PENTECOSTAL. Gracias por su sugerencia: «" + s["texto"][:200] + "»\n\n"
        webbrowser.open(f"https://wa.me/{telefono(s['contacto'])}?text={quote(texto)}")

    def exportar(self):
        ruta = filedialog.asksaveasfilename(defaultextension=".csv", initialfile="sugerencias-pk.csv", filetypes=[("CSV para Excel", "*.csv")])
        if ruta:
            try:
                messagebox.showinfo("Exportar", f"Sugerencias exportadas: {self.base.exportar(ruta)}")
            except OSError:
                messagebox.showerror("Exportar", "No se pudo guardar. Si el archivo está abierto en Excel, ciérrelo.")

    def copiar(self):
        self.clipboard_clear()
        self.clipboard_append(self.base.codigo_google())
        self.lbl_buzon.configure(text="Código copiado. Péguelo en Apps Script. Lleva su clave privada: no lo comparta.")

    def configurar(self):
        url = self.url.get()

        def fin(_, error):
            self.pintar()
            self.lbl_buzon.configure(text=error or "Listo: el buzón respondió y quedó guardado en PK-PENTECOSTAL. "
                                     "Las iglesias lo tendrán cuando publique la próxima actualización.")
        if self._tarea(lambda: self.base.configurar(url), fin):
            self.lbl_buzon.configure(text="Probando el buzón…")


if __name__ == "__main__":
    if sys.platform == "win32":
        ctypes.windll.shcore.SetProcessDpiAwareness(1)  # letra nítida
    Programa().mainloop()
