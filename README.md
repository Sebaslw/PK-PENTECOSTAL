<div align="center">

<img src="assets/readme/banner.svg" alt="PK-PENTECOSTAL — Biblia, canciones y rótulos para proyector y OBS" width="100%"/>

<br/>

![Actualizado](https://img.shields.io/badge/actualizado-29_nov_2026-f59e0b?style=for-the-badge)
![Windows](https://img.shields.io/badge/Windows-10%20%C2%B7%2011%20(64%20bits)-0078D4?style=for-the-badge&logo=windows&logoColor=white)
![Sin Node.js](https://img.shields.io/badge/no%20necesita-Node.js-339933?style=for-the-badge&logo=electron&logoColor=white)
![OBS Studio](https://img.shields.io/badge/OBS_Studio-28%2B-302E31?style=for-the-badge&logo=obsstudio&logoColor=white)
![macOS](https://img.shields.io/badge/macOS-000000?style=for-the-badge&logo=apple&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black)
![Sin internet](https://img.shields.io/badge/funciona-sin_internet-1d4ed8?style=for-the-badge)

### Proyecte la Palabra y la alabanza en el proyector de la iglesia y en la transmisión en vivo, desde un solo panel.

**[Funciones](#-funciones)** ·
**[Capturas](#-capturas)** ·
**[Instalación](#-instalación)** ·
**[OBS Studio](#-obs-studio)** ·
**[Control móvil](#-control-desde-el-celular)** ·
**[Idiomas](#-idiomas)** ·
**[Atajos](#atajos)** ·
**[Manual PDF](Manual%20PK-PENTECOSTAL.pdf)** ·
**[Historial de cambios](CHANGELOG.md)** ·
**[Licencia](LICENSE)**

</div>

---

## ✨ ¿Qué es PK-PENTECOSTAL?

**PK-PENTECOSTAL** es un software gratuito para iglesias que muestra **versículos de la Biblia, letras de canciones, anuncios y rótulos con nombres** en:

- 📽️ **El proyector o el TV de la iglesia**, a pantalla completa con fondos de imagen o video.
- 🎬 **La transmisión en vivo con OBS Studio**, como capa transparente (tercio inferior, banner o pantalla completa).
- 📱 **Cualquier celular o iPad**, que sirve como control remoto con solo escanear un código QR.

Todo corre en **un solo computador**, se maneja desde el **navegador** y **no necesita internet** durante el culto.

<div align="center">

<img src="assets/readme/funciones.svg" alt="Funciones: Biblia, Canciones, OBS Studio, Proyector, Control móvil, Bilingüe" width="100%"/>

</div>

---

## 🚀 Funciones

<table>
<tr>
<td width="50%" valign="top">

### 📖 Biblia
- **9 versiones**: Reina Valera 1960, NVI, NTV, Dios Habla Hoy, TLA, PDT, King James, World English Bible y Bible in Basic English.
- Búsqueda por referencia en lenguaje natural: `jn 3 16`, `sal 23`, `1 co 13:4-7`.
- Búsqueda por palabras en toda la Biblia.
- Varios versículos juntos con **Shift + clic**.
- Pasa de capítulo automáticamente con las flechas.
- Historial de lo que se proyectó.

</td>
<td width="50%" valign="top">

### 🎵 Canciones
- **6 cancioneros** incluidos: Corario IPUC Castilla, Himnario Lluvias de Bendición, Infantiles, Mi Cancionero, Manantial de Inspiración y Canciones.
- Editor de canciones integrado con **respaldo automático** antes de cada cambio. Desde la **2.0.8** el guardado es seguro en Windows: funciona aunque la carpeta esté **oculta** o sea de **solo lectura** (antes daba `EPERM`), no duplica canciones y, si algo falla, el editor no pierde lo escrito.
- **🌐 CANCIONES EN LÍNEA IPUC** (2.0.8): las **3.000+ letras** de [generacionpentecostal.com](https://www.generacionpentecostal.com/letras-de-canciones/) consultadas en vivo (necesita internet). Búsquelas, proyéctelas al momento o pulse **💾 Guardar en mi cancionero** para tenerlas sin internet. Si no encuentra una canción en sus cancioneros, el botón **🌐 Buscar … en CANCIONES EN LÍNEA IPUC** la busca allí.
- Teclas **1..9** para saltar a la estrofa que quiera.
- Respeta coros y estrofas numeradas; al proyectar quita las marcas de repetición `//así//` y los espacios sobrantes.
- **Todas las canciones con el mismo tamaño de letra**: una estrofa larga se reparte sola en diapositivas parejas (*Estilo → Líneas por diapositiva*, 4 por defecto).
- **Letra grande para pantalla LED**: Montserrat extra negrita, blanco puro y sombra suave; el tamaño se ajusta con *Estilo → Letras por renglón* (22 por defecto: menos letras = letra más grande). Las estrofas escritas en una sola línea se parten solas por las comas.

</td>
</tr>
<tr>
<td valign="top">

### 🎬 Módulo OBS
- Capas listas para **Fuente de Navegador** (1920×1080 transparente).
- **Rótulos** de nombres con un clic, listas, colores, temporizador, borde y plantillas.
- **Banner** con fondo de imagen/video y efectos: partículas, nieve, bokeh, estrellas y rayos.
- Control de OBS por **WebSocket**: botón TRANSMITIR, escenas con miniaturas, Stinger, transiciones, cámaras y audio con vúmetros.

</td>
<td valign="top">

### 📽️ Proyector y pantallas
- Botón **Proyectar**: abre sola la ventana en la 2ª pantalla a pantalla completa.
- Fondos de **imagen o video**. Botón **➕ Añadir fondo** (o arrastrar y soltar): se guardan solos en **⭐ Mis fondos** y siguen ahí cada vez que abre el programa. **La galería se ve completa apenas abre el programa**: cada fondo trae su miniatura lista.
- 🎬 **Videos con sonido** (nuevo en 2.1.0): el informe misionero, un testimonio o un anuncio se proyectan **con su audio** desde la pestaña **🎬 Videos**, con pausa, barra para ir a cualquier parte, volumen y repetir. Suena solo el proyector (el monitor del panel va en silencio).
- 🖼️ **Fondo distinto para cada sección** (Biblia, canciones, textos) y 📖 **título de los Salmos** encima del versículo 1.
- 🎸 **Acordes para los músicos** (nuevo, diciembre 2026): cada canción puede llevar sus acordes (se pegan con los acordes encima de la letra y se acomodan solos). Los músicos los ven en su celular o tableta (**🎸 Músicos** → código QR, `/musicos`): siguen la canción que abre el operador, marcan la estrofa en pantalla y cada uno transporta, pone capo o cambia a Do Re Mi en su teléfono.
- 🔎 **Buscador global** (Ctrl+Shift+F): una palabra busca a la vez en todas las Biblias, todos los cancioneros y las notas; encuentra el versículo aunque se recuerde con otra traducción.
- ⛪ **Pestaña Iglesia**: asistencia con conteo desde varios celulares a la vez, informe por mes y a Excel, y datos de la congregación para la bienvenida y los textos (`{congregacion}`, `{pastor}`, `{fecha}`…).
- **Mismo tamaño de letra** en todas las diapositivas de una canción (y en los versículos de un capítulo): nada de estrofas gigantes y otras diminutas.
- Estilo a su gusto: fuente, tamaño, sombra, contorno, mayúsculas, alineación y transiciones.
- **Pantalla negra**, **ocultar texto** y **limpiar** con una tecla.

</td>
</tr>
<tr>
<td valign="top">

### 🌗 Modo oscuro y modo claro (nuevo, 12 de diciembre de 2026)
- Botón de **apariencia** arriba a la derecha: **Azul PK** (la de siempre), **Oscuro** (negro y gris), **Claro** (fondo blanco) o **Automático** (igual que Windows).
- Se recuerda en cada equipo y solo cambia el panel: el proyector y OBS se ven igual.

### 📋 Culto organizado (nuevo, diciembre 2026)
- **Orden del culto** (pestaña **Culto**): se arma antes con las canciones, lecturas, notas y anuncios; en el culto **Siguiente ▶** (o Ctrl+↓) abre cada cosa en orden. Se maneja también desde el celular.
- 🎤 **Vista de escenario** (`/escenario`, con QR para tableta): para el púlpito y los cantantes, con lo que está al aire, lo que sigue, «3 de 8», el reloj y **mensajes privados** del operador («Quedan 5 minutos»).
- 🚨 **Aviso en pantalla**: un texto encima de lo que se proyecta, sin quitarlo, que se va solo («Se solicita al dueño del vehículo…»). En OBS solo si se marca.
- ⭐ **Favoritos**: la estrella junto al título; la barra de favoritos abre lo guardado con un clic.

### ✨ Pantalla y actividades (nuevo, diciembre 2026)
- **Animaciones en pantalla** (fuego, luces, lluvia de bendición, estrellas, confeti…), **temas de pantalla** (franja, tarjeta de vidrio, marco dorado, cine…) y **entrada de la letra** (palabra por palabra, máquina de escribir…).
- 🎮 **Juego de preguntas bíblicas** con el público respondiendo desde el celular, 🎡 **ruleta / sorteo**.
- 📊 **Presentaciones** (PDF, PowerPoint, imágenes), 🎶 **música de fondo**, 🎤 **karaoke** y 💬 **chat entre operadores**.

### 📱 Control desde el celular
- Escanee un **código QR** y el teléfono queda vinculado. Sin instalar nada.
- Vistas **Elegir · Diapositivas · Monitor** y barra de control ◀ Negro Ocultar Limpiar ▶.
- Solo los teléfonos vinculados pueden cambiar lo que se proyecta.
- **Wi-Fi propio**: el computador crea la red `PK-PENTECOSTAL` cuando no hay Wi-Fi o la red bloquea equipos (Windows).

</td>
<td valign="top">

### 🌐 Idiomas
- Interfaz en **Español latino, English US y English UK**; cambia al instante en el computador y en los celulares.
- Cada Biblia en español tiene su **pareja en inglés** (RV1960 → KJV, NVI/NTV → WEB, DHH/TLA/PDT → BBE).
- Canciones traducidas al inglés y **traductor automático con IA que funciona sin internet**.

</td>
</tr>
</table>

---

## 📸 Capturas

<div align="center">

### Panel principal · Biblia
<img src="docs/manual/img/01-panel-biblia.png" alt="Panel principal con la Biblia" width="92%"/>

<br/><br/>

### Así se ve en el proyector
<table>
<tr>
<td><img src="Imagenes/Ejemplo%20versiculo%20biblia.png" alt="Versículo proyectado"/></td>
<td><img src="Imagenes/Ejemplo%20letra%20cancion.png" alt="Letra de canción proyectada"/></td>
</tr>
<tr>
<td align="center"><b>Versículo</b></td>
<td align="center"><b>Letra de canción</b></td>
</tr>
</table>

<br/>

### Canciones y estilo
<table>
<tr>
<td><img src="docs/manual/img/02-canciones.png" alt="Canciones"/></td>
<td><img src="docs/manual/img/05-estilo.png" alt="Estilo"/></td>
</tr>
<tr>
<td><img src="docs/manual/img/04-fondos.png" alt="Fondos"/></td>
<td><img src="docs/manual/img/11-editor-cancion.png" alt="Editor de canciones"/></td>
</tr>
<tr>
<td colspan="2"><img src="docs/manual/img/22-videos.png" alt="Videos con sonido: informe misionero al aire"/></td>
</tr>
</table>

<br/>

### Módulo OBS · Rótulos y Banner
<table>
<tr>
<td><img src="docs/manual/img/06-obs-overlay.png" alt="OBS Overlay - Rótulos"/></td>
<td><img src="docs/manual/img/07-obs-banner.png" alt="OBS Banner"/></td>
</tr>
<tr>
<td colspan="2"><img src="docs/manual/img/09-salida-pantalla.png" alt="Salida a pantalla completa"/></td>
</tr>
</table>

<br/>

### Control desde el celular
<table>
<tr>
<td width="25%"><img src="docs/manual/img/14-movil-vincular.png" alt="Vincular celular"/></td>
<td width="25%"><img src="docs/manual/img/15-movil-elegir.png" alt="Elegir"/></td>
<td width="25%"><img src="docs/manual/img/16-movil-diapositivas.png" alt="Diapositivas"/></td>
<td width="25%"><img src="docs/manual/img/17-movil-monitor.png" alt="Monitor"/></td>
</tr>
<tr>
<td align="center">Vincular</td><td align="center">Elegir</td><td align="center">Diapositivas</td><td align="center">Monitor</td>
</tr>
</table>
<img src="docs/manual/img/13-ventana-qr.png" alt="Ventana del código QR" width="70%"/>

<br/><br/>

### Bilingüe · English
<table>
<tr>
<td><img src="docs/manual/img/20-ingles-biblia.png" alt="Biblia en inglés"/></td>
<td><img src="docs/manual/img/21-ingles-canciones.png" alt="Canciones en inglés"/></td>
</tr>
</table>

<br/>

### Pantallas de bienvenida y cierre
<table>
<tr>
<td><img src="Imagenes/Pantalla%20de%20bienvenida.png" alt="Pantalla de bienvenida"/></td>
<td><img src="Imagenes/Pantalla%20de%20cierre.png" alt="Pantalla de cierre"/></td>
</tr>
</table>

</div>

---

## 🧭 Cómo funciona

```mermaid
flowchart LR
    subgraph PC["💻 Computador"]
        S["⚙️ PK-PENTECOSTAL.exe<br/>servidor interno · pkipuc.localhost"]
        D[("📚 biblias/<br/>🎵 cancioneros/<br/>🖼️ fondos/")]
        D --> S
    end
    S -- "Panel de control" --> P["🖥️ Ventana del programa<br/>pkipuc.localhost"]
    S -- "Pantalla completa" --> R["📽️ Proyector / TV<br/>puerto 8889"]
    S -- "Capa transparente" --> O["🎬 OBS Studio<br/>/capa · /salida"]
    S -- "Wi-Fi + QR" --> M["📱 Celulares<br/>Android · iPhone"]
    P <-. "WebSocket" .-> O
```

Desde la **versión 2.0**, PK-PENTECOSTAL es una **aplicación de escritorio para Windows** (Electron). Trae su propio motor (el Node.js de Electron) para el servidor interno: **no hay que instalar Node.js**, abrir consolas ni configurar puertos.

```mermaid
flowchart LR
    E["🪟 PK-PENTECOSTAL.exe<br/>(una sola instancia)"] -- "inicia y vigila" --> S2["⚙️ server.js<br/>proceso interno"]
    S2 -- "puerto 8888 u otro libre" --> V["🖥️ Ventana del panel"]
    E -- "si se cae, lo reinicia" --> S2
    S2 --- DD[("📁 Datos del usuario<br/>%APPDATA%/PK-PENTECOSTAL")]
```

El servidor sigue siendo **JavaScript puro, sin dependencias**: la misma carpeta también funciona con Node.js instalado (macOS, Linux o desarrollo).

---

## 📦 Instalación

### 🪟 Windows 10 / 11 (64 bits) — recomendado

Descargue desde la **[página web](https://sebaslw.github.io/pk-pentecostal.io/)** o desde **[Releases](https://github.com/Sebaslw/PK-PENTECOSTAL/releases/latest)**:

| Archivo | Para qué |
|---|---|
| **`PK-PENTECOSTAL-Instalador.exe`** | Doble clic → *Siguiente*. Crea el acceso directo en el **Escritorio** y en el **menú Inicio**. Se desinstala desde *Configuración → Aplicaciones*. |
| **`PK-PENTECOSTAL-Portable.exe`** | No se instala: doble clic y listo. Ideal para una memoria USB. |

**No necesita Node.js** ni ningún otro programa. Al abrirlo:

1. Si ya estaba abierto, solo se muestra la ventana (nunca se abren dos servidores).
2. Inicia el servidor interno y elige el puerto: **8888**, o el siguiente libre si otro programa lo usa (sin cerrar ese programa).
3. Abre el panel en su propia ventana. Si el servidor interno se cae, se reinicia solo.

> 🖱️ Menú del programa: pulse **Alt** → *Archivo* (abrir en el navegador, carpeta de datos, importar una versión anterior, registro de eventos), *Ver* (pantalla completa, zoom) y *Ayuda* (manual PDF). **F11** = pantalla completa.

> 🔒 **Marca protegida:** el logo y los archivos del programa van en un paquete verificado. Si se alteran, PK-PENTECOSTAL no los muestra y pide reinstalar (sus datos se conservan).

#### 🔄 Se actualiza solo
Desde la **2.0.3**, la versión instalada busca actualizaciones al abrir (y cada 6 horas) en las Releases de GitHub. Si hay una nueva: **aviso de Windows** → se descarga sola en segundo plano → **«✅ ¡Tenemos ajustes nuevos!»** con **Reiniciar PK-PENTECOSTAL** o **Más tarde (al cerrar)** → se instala **encima, sin desinstalar** (canciones, fondos, ajustes y claves se conservan) → al abrir dice **«✅ PK-PENTECOSTAL se actualizó»**. También: *Alt → Ayuda → Buscar actualizaciones…* o el botón de versión del pie. La portable avisa y da el enlace. *(Para publicar: `npm run poner-version -- x.y.z` pone la versión en todos los archivos; luego `npm run dist`, `web/crear-zip.ps1` y subir a la Release `latest.yml` y el `.blockmap` junto al instalador. Anote los cambios en [CHANGELOG.md](CHANGELOG.md).)*

#### ¿Dónde quedan mis datos?

| Versión | Carpeta de datos |
|---|---|
| Windows instalada | `%APPDATA%\PK-PENTECOSTAL` (se **conserva** al actualizar y al desinstalar) |
| Windows portable | `PK-PENTECOSTAL datos`, al lado del `.exe` |
| macOS | `~/Library/Application Support/PK-PENTECOSTAL` |
| Linux | `~/.config/PK-PENTECOSTAL` |

Ahí viven `BSPK/` (ajustes, claves de los celulares, respaldos, fondos subidos, registro de eventos en `BSPK/logs`), los cancioneros con sus cambios y la biblioteca de OBS. Los archivos del programa nunca se modifican.

#### ¿Venía de la versión de carpeta (1.x)?

Abra PK-PENTECOSTAL → **Alt → Archivo → Importar datos de una versión anterior…** → elija la carpeta donde estaba `PK-PENTECOSTAL.vbs`. Se copian sus ajustes, claves, canciones, stingers y fondos subidos; **antes se guarda una copia** de lo actual en `BSPK/respaldos`. También sirve el **💾 Respaldo** (.zip) de siempre.

### 🍎 macOS y 🐧 Linux — app de escritorio (desde 2.0.9)

Descárguela de la [página](https://sebaslw.github.io/pk-pentecostal.io/#descargas) o de la [Release](https://github.com/Sebaslw/PK-PENTECOSTAL/releases/latest). No necesita Node.js.

| Sistema | Archivo | Cómo instalarlo |
|---|---|---|
| 🍎 **macOS** (Intel y Apple M1/M2/M3/M4) | `PK-PENTECOSTAL-x.y.z-mac.dmg` | Abra el `.dmg` y arrastre la app a **Aplicaciones**. La primera vez: clic derecho → **Abrir** (macOS 15: *Ajustes → Privacidad y seguridad → Abrir igualmente*). |
| 🐧 **Ubuntu / Mint / Debian** | `PK-PENTECOSTAL-x.y.z-linux-amd64.deb` | `sudo apt install ./PK-PENTECOSTAL-x.y.z-linux-amd64.deb` (se actualiza solo; pide la contraseña para instalar la nueva). |
| 🐧 **Cualquier Linux** | `PK-PENTECOSTAL-x.y.z-linux-x86_64.AppImage` | `chmod +x` y doble clic (se actualiza solo). En Ubuntu 24.04, si no abre: `--no-sandbox` o use el `.deb`. |

Los instaladores de Mac y Linux los compila y **prueba en máquinas reales** el flujo [`.github/workflows/mac-linux.yml`](.github/workflows/mac-linux.yml) cada vez que se publica una Release (abre el programa y comprueba el servidor, las 9 Biblias completas, los cancioneros y el panel). El mismo flujo compila y prueba también el instalador de **Windows**; ese solo se sube a la Release si se pide a mano (*subir_windows*), porque la página guarda la huella SHA-256 del `.exe` compilado en el computador de desarrollo.

> 🍎 **Mac:** avisa cuando hay versión nueva y abre la página, pero no se instala solo: la actualización automática en macOS exige firmar la app con un certificado de Apple Developer (de pago).

### 📦 Desde el código fuente (cualquier sistema)

Requiere **[Node.js](https://nodejs.org) 16 o superior**. Descargue el `.zip` del código fuente (Releases) o `git clone`, y:

> 📦 **El `.zip` ya trae Node.js:** la carpeta **`NODEJS/`** incluye los instaladores **oficiales** de Node.js LTS para **Windows** (`.msi`) y **macOS** (`.pkg`), con sus huellas SHA-256 (`SHASUMS256.txt`). No hay que buscar nada en internet: si falta Node.js, `PK-PENTECOSTAL.vbs`, `PK-PENTECOSTAL.bat` e `iniciar-mac.command` ofrecen abrir ese instalador. Instrucciones en `NODEJS/LEEME - Instalar Node.js.txt`.

| Sistema | Cómo abrirlo |
|---|---|
| 🪟 **Windows** | Doble clic en **`PK-PENTECOSTAL.vbs`** (sin ventana negra) o **`PK-PENTECOSTAL.bat`** (muestra las direcciones y los errores). |
| 🍎 **macOS** | Doble clic en **`iniciar-mac.command`** (la primera vez: clic derecho → Abrir). |
| 🐧 **Linux** | `chmod +x iniciar-linux.sh && ./iniciar-linux.sh` · Para agregarlo al menú: `./iniciar-linux.sh --instalar` |

El panel se abre en el navegador en **http://pkipuc.localhost**. En este modo los datos viven en `BSPK/`, al lado de `PK-PENTECOSTAL/`, como siempre.

> 🏷️ **Dirección con nombre:** Chrome, Edge, Firefox y OBS envían cualquier dirección `*.localhost` al propio computador, sin instalar nada. Si otro programa ya usa el puerto 80, la dirección pasa a ser `http://pkipuc.localhost:8888` (o el puerto que el programa haya elegido). Los celulares usan la IP de la red; el QR del panel siempre trae la dirección correcta.

### 🛠️ Para desarrolladores

```bash
npm install          # Electron y electron-builder (solo para compilar)
npm start            # abre la app de escritorio
npm run probar       # pruebas del servidor (primer inicio, puertos, instancias)
npm run miniaturas   # crea las miniaturas de fondos/ (fondos-miniaturas/) — también lo hace npm run dist
npm run dist         # crea dist/PK-PENTECOSTAL-Instalador.exe y dist/PK-PENTECOSTAL-Portable.exe
powershell -ExecutionPolicy Bypass -File web\crear-zip.ps1   # .zip del código fuente + datos de la página web
```

### (Opcional) Traductor automático sin internet — versión de código fuente

```bash
node PK-PENTECOSTAL/traductor/instalar.js
```

Instala la librería en la carpeta privada `BSPK/` y descarga **una sola vez** el modelo abierto *Helsinki-NLP opus-mt-es-en* (~115 MB). Después traduce canciones al inglés sin conexión.

---

## 🎬 OBS Studio

**Fuentes → + → Navegador** · Ancho **1920** · Alto **1080** · y una de estas URL:

| URL | Qué muestra |
|---|---|
| `http://pkipuc.localhost/capa` | Rótulos + Banner *(recomendado)* |
| `http://pkipuc.localhost/capa?solo=overlay` | Solo rótulos (nombres) |
| `http://pkipuc.localhost/capa?solo=banner` | Solo banner (versículos / letras) |
| `http://pkipuc.localhost/salida?modo=obs` | Tercio inferior clásico |
| `http://pkipuc.localhost/salida?modo=pantalla` | Pantalla completa con fondo |
| `http://pkipuc.localhost/salida?modo=pantalla&fondo=0` | Pantalla completa transparente |
| `http://pkipuc.localhost/salida?modo=chroma` | Fondo verde (ATEM, vMix) |
| `http://pkipuc.localhost/stinger` | Stinger (transición a pantalla completa) |
| `http://pkipuc.localhost/cuenta` | Solo la cuenta regresiva |

> ⚡ **Stingers:** pestaña **OBS → STINGERS**. Transiciones a pantalla completa con logo, sonido, efectos y textos animados (iris, persianas, barrido, rombo, giro 3D, mosaico, cortina, zoom y destello). Agregue `http://pkipuc.localhost/stinger` a sus escenas (o use *“Añadir el stinger a todas las escenas”*) y active *“Cambio de escena con stinger”* para cambiar de escena sin cortes. Si tiene ProyectoRP, *“Importar desde ProyectoRP”* trae sus stingers, logos, sonidos, fuentes y overlay tal cual.

> ⏳ **Cuenta regresiva** "EMPEZAMOS EN…" (OBS → Overlay) · 🎞 **Banners laterales** de ProyectoRP y versión PK (OBS → Banner → Diseño) · ⌨️ **S** = stinger · 💾 **Respaldo** completo en un .zip · ⬆ **Aviso de versión nueva** (pie de página).

> 💡 **Control de OBS desde el panel (OBS 28+):** en OBS vaya a *Herramientas → Ajustes del servidor WebSocket → Habilitar*. En el panel: pestaña **OBS → Conectar**. Desde la **2.0.4**, si OBS está en el mismo computador, el programa lee solo el puerto y la contraseña de OBS (y corrige los guardados si ya no coinciden); la contraseña nunca sale del PC. Para un OBS en **otra máquina** de la red: **⚙ → 🔎 Buscar OBS en la red** (o escriba la IP) → contraseña → *Guardar y conectar*; la capa y el stinger se crean en OBS con la IP de este computador (`http://192.168.x.x:8888/capa`). Permita OBS en el Firewall de Windows de ese equipo. También puede pulsar *"Añadir la capa…"* para que se cree sola.

---

## 📱 Control desde el celular

1. Conecte el teléfono al **mismo Wi-Fi** que el computador.
2. En el panel pulse **📱 Celular**.
3. Escanee el **código QR** con la cámara y toque el enlace. ¡Listo!

Para tenerlo como app: menú del navegador → **Agregar a pantalla de inicio**.
**Desvincular todos** genera un código nuevo y desconecta a todos los teléfonos.

> 🛜 **Sin Wi-Fi o en redes que bloquean** (hoteles, invitados): en la ventana del QR elija **Wi-Fi propio → Crear Wi-Fi propio**. Escanee el QR ① para unirse a la red y el QR ② para abrir el panel. *(Windows, hasta 8 teléfonos.)*

---

## 🌐 Idiomas

Pestaña **🌐 Idiomas** → elija **Español latino**, **English (US)** o **English (UK)**.

| Biblia en español | Pareja en inglés |
|---|---|
| Reina Valera 1960 | King James Version (KJV) |
| NVI · NTV | World English Bible (WEB) |
| DHH · TLA · PDT | Bible in Basic English (BBE) |

Las citas salen en inglés (*John 3:16*) y se puede buscar `juan 3:16` o `jn 3:16` en cualquier idioma. Las traducciones de canciones se guardan aparte en `cancioneros/traducciones/`, sin tocar los cancioneros originales.

---

<a id="atajos"></a>

## ⌨️ Atajos de teclado

| Tecla | Acción |
|---|---|
| `Clic` | Mandar al aire |
| `Shift` + `Clic` | Varios versículos juntos |
| `←` `→` / `Espacio` | Anterior / siguiente (cambia de capítulo solo) |
| `1` … `9` | Ir a la estrofa N de la canción |
| `Esc` | Quitar el texto del aire |
| `B` | Pantalla negra |
| `H` | Ocultar texto (deja el fondo) |
| `Ctrl` + `K` | Buscar referencia (`jn 3 16`, `sal 23`, `1 co 13:4-7`) |
| `Ctrl` + `S` | Guardar ajustes del módulo OBS |
| `S` | Stinger completo (entra y sale) |
| `Shift` + `S` | Stinger: cubrir / descubrir |

---

## 🗂️ Estructura del proyecto

```text
PK-PENTECOSTAL/
├── electron/                      ← App de escritorio: main.js (ventana, servidor, instancias) y splash
├── package.json                   ← Compilación del instalador y el portable (electron-builder)
├── PK-PENTECOSTAL.vbs / .bat      ← Abrir desde el código fuente en Windows (con Node.js)
├── iniciar-mac.command            ← Abrir en macOS
├── iniciar-linux.sh               ← Abrir en Linux
├── Manual PK-PENTECOSTAL.pdf      ← Manual de usuario completo
├── BSPK/                          ← Privado: ajustes, claves, stingers, respaldos (no se sube)
├── PK-PENTECOSTAL/
│   ├── server.js                  ← Servidor local (JavaScript puro, sin dependencias)
│   ├── public/                    ← Panel, proyector, capas OBS y vista móvil
│   ├── traductor/                 ← Traductor español → inglés sin internet (opcional)
│   └── LEEME.txt                  ← Guía rápida en texto
├── biblias/                       ← Versiones de la Biblia
├── cancioneros/                   ← Cancioneros + traducciones al inglés
├── fondos/                        ← Imágenes y videos de fondo
├── fondos-miniaturas/             ← Miniaturas listas de los fondos (npm run miniaturas)
├── NODEJS/                        ← Instaladores oficiales de Node.js (solo en el .zip)
├── css/font/                      ← Tipografías
├── Imagenes/                      ← Fondos de pantalla y ejemplos
└── docs/                          ← Manual (HTML → PDF) y documentos de diseño
```

Todo lo privado de cada instalación vive en la carpeta **`BSPK/`** (en la app de escritorio, dentro de la carpeta de datos; desde el código fuente, al lado de `PK-PENTECOSTAL/`): ajustes y claves de los celulares (`config.json`), stingers y su biblioteca, respaldos, fondos subidos, videos muy pesados y el traductor. Se crea sola la primera vez y **no se sube al repositorio**. Si actualiza desde una versión anterior, el programa mueve ahí sus archivos automáticamente al abrirse.

---

## ❓ Problemas comunes

<details>
<summary><b>"EPERM: operation not permitted" al guardar una canción</b></summary>

Corregido en la **2.0.8**. Pasaba al usar el .zip con los archivos de `cancioneros/` marcados como **ocultos** o de **solo lectura** (Windows no deja sobrescribirlos directamente). Ahora el programa guarda en un archivo nuevo y lo reemplaza de forma segura. Si la carpeta no deja escribir en absoluto (memoria USB protegida, *Acceso controlado a carpetas* de Windows Defender), las canciones se guardan en `%APPDATA%PK-PENTECOSTALcancioneros-guardados` y se siguen leyendo de allí. No hace falta abrir el programa como administrador.
</details>

<details>
<summary><b>"El puerto 8888 está ocupado"</b></summary>

Ya no hace falta hacer nada: si otro programa (por ejemplo, el Proyektor original) usa el puerto 8888, PK-PENTECOSTAL elige solo el siguiente libre (8890, 8891…) y **no cierra** el otro programa. El puerto en uso queda anotado en `BSPK/puerto.json`. Si PK-PENTECOSTAL ya estaba abierto, abrirlo de nuevo solo muestra la ventana.
</details>

<details>
<summary><b>El celular no abre la página</b></summary>

- Revise que ambos estén en el **mismo Wi-Fi** (no en datos móviles).
- Si el computador tiene varias redes, elija otra en **"Red:"**.
- Permita el programa en el Firewall de Windows (PowerShell como administrador):

```powershell
New-NetFirewallRule -DisplayName "PK-PENTECOSTAL (celulares en la red local)" -Direction Inbound -Protocol TCP -LocalPort 8888-8999 -RemoteAddress LocalSubnet -Action Allow
```

- O use **Wi-Fi propio** desde la ventana del QR.
- En la app de escritorio, la primera vez Windows pregunta si permite a *PK-PENTECOSTAL* usar la red: marque **Redes privadas** y pulse *Permitir*.
</details>

<details>
<summary><b>El programa no abre o muestra un error</b></summary>

Los mensajes de error explican qué pasó. Para más detalle: **Alt → Archivo → Ver registro de eventos** (`BSPK/logs/escritorio.log` y `servidor.log`). Si el servidor interno se cierra solo, el programa lo reinicia automáticamente.
</details>

<details>
<summary><b>El proyector no se abre en la segunda pantalla</b></summary>

En Chrome / Edge, la primera vez acepte el permiso **"administrar ventanas en todas las pantallas"**. En otros navegadores, lleve la ventana al proyector y pulse **F** o **F11**.
</details>

---

<div align="center">

### 🙏 Hecho con amor

**Sebastián López** · IPUC Natania 6ª Etapa
Zona Especial Misionera — Archipiélago de San Andrés, Providencia y Santa Catalina 🇨🇴

<br/>

> *«Por toda la tierra salió su voz, y hasta el extremo del mundo sus palabras.»*
> **— Salmos 19:4**

<br/>

<img src="PK-PENTECOSTAL/public/icono-192.png" alt="PK-PENTECOSTAL" width="72"/>

</div>
