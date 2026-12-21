/**
 * PK-PENTECOSTAL · Buzón de sugerencias (Google Apps Script)
 * Sirve pegado en una hoja (Extensiones → Apps Script) o como proyecto suelto: en ese caso crea su propia
 * hoja «Sugerencias PK-PENTECOSTAL» en su Google Drive la primera vez.
 * Cualquiera puede DEJAR una sugerencia; solo quien tiene la CLAVE puede LEERLAS.
 * No copie este archivo a mano: use el botón «Copiar código» del programa, que ya pone la clave.
 */
var CLAVE = '__CLAVE__';
var COLUMNAS = ['id', 'recibida', 'fecha', 'tipo', 'texto', 'nombre', 'iglesia', 'contacto', 'version', 'sistema'];
var LARGO = { id: 40, fecha: 30, tipo: 20, texto: 2000, nombre: 80, iglesia: 120, contacto: 80, version: 20, sistema: 20 };
var MAXIMO_POR_DIA = 300; // freno contra abusos

function doGet() { return responder({ ok: true, mensaje: 'Buzón de PK-PENTECOSTAL activo' }); }

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.accion === 'leer') return leer(d);
    if (d.accion === 'sugerencia') return recibir(d);
    return responder({ ok: false, error: 'Orden desconocida' });
  } catch (err) { return responder({ ok: false, error: 'No se pudo procesar' }); }
}

function recibir(d) {
  var id = String(d.id || ''), texto = String(d.texto || '').trim();
  if (!/^[0-9a-f-]{36}$/.test(id) || texto.length < 5) return responder({ ok: false, error: 'Formato inválido' });
  var candado = LockService.getScriptLock();
  candado.waitLock(10000);
  try {
    var h = hoja();
    // Si el programa reintenta la misma sugerencia no se repite
    if (h.getLastRow() > 1 && h.getRange(2, 1, h.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext()) {
      return responder({ ok: true, repetida: true });
    }
    var prop = PropertiesService.getScriptProperties(), ahora = new Date().toISOString(), hoy = ahora.slice(0, 10);
    var cuenta = JSON.parse(prop.getProperty('cuenta') || '{}');
    var n = cuenta.dia === hoy ? cuenta.n : 0;
    if (n >= MAXIMO_POR_DIA) return responder({ ok: false, error: 'Buzón lleno por hoy' });
    h.appendRow(COLUMNAS.map(function (c) {
      // El apóstrofo obliga a guardar texto: una sugerencia nunca se ejecuta como fórmula
      return "'" + (c === 'recibida' ? ahora : String(d[c] == null ? '' : d[c]).slice(0, LARGO[c]));
    }));
    prop.setProperty('cuenta', JSON.stringify({ dia: hoy, n: n + 1 }));
    return responder({ ok: true });
  } finally { candado.releaseLock(); }
}

function leer(d) {
  if (d.clave !== CLAVE) return responder({ ok: false, error: 'Clave incorrecta' });
  var h = hoja(), n = h.getLastRow() - 1;
  var filas = n > 0 ? h.getRange(2, 1, n, COLUMNAS.length).getDisplayValues() : [];
  return responder({ ok: true, sugerencias: filas.map(function (f) {
    var o = {};
    COLUMNAS.forEach(function (c, i) { o[c] = f[i].replace(/^'/, ''); });
    return o;
  }) });
}

function hoja() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  if (!libro) {
    var prop = PropertiesService.getScriptProperties(), id = prop.getProperty('hoja');
    if (id) libro = SpreadsheetApp.openById(id);
    else { libro = SpreadsheetApp.create('Sugerencias PK-PENTECOSTAL'); prop.setProperty('hoja', libro.getId()); }
  }
  var h = libro.getSheetByName('Sugerencias');
  if (!h) { h = libro.insertSheet('Sugerencias'); h.appendRow(COLUMNAS); h.setFrozenRows(1); }
  return h;
}

function responder(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
