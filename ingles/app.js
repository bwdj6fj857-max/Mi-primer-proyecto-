/* =====================================================================
   INGLÉS B1 · lógica de la app
   Partes:
     1. Utilidades (crear elementos, fechas, mezclar)
     2. Leer el curso de contenido.js
     3. Comparar respuestas y elegir opciones falsas
     4. Guardar el progreso (cajas, días, racha, copia de seguridad)
     5. Audio (voz del móvil)
     6. Pantallas: Hoy, Curso, Buscar, Progreso
     7. Sesión de estudio (lección, ejercicios y repasos)
     8. Diálogos por papeles
     9. Arranque
   ===================================================================== */
"use strict";

(function () {

  /* ================== 1. UTILIDADES ================== */

  const $ = (selector, raiz) => (raiz || document).querySelector(selector);

  // Crea un elemento: h("button", { class: "boton", onclick: fn }, "Texto")
  function h(etiqueta, props, ...hijos) {
    const e = document.createElement(etiqueta);
    if (props) {
      for (const [clave, valor] of Object.entries(props)) {
        if (valor === null || valor === undefined || valor === false) continue;
        if (clave === "class") e.className = valor;
        else if (clave === "text") e.textContent = valor;
        else if (clave === "svg") e.innerHTML = valor; // solo iconos fijos de este archivo
        else if (clave.startsWith("on")) e.addEventListener(clave.slice(2), valor);
        else e.setAttribute(clave, valor === true ? "" : valor);
      }
    }
    for (const hijo of hijos.flat()) {
      if (hijo === null || hijo === undefined || hijo === false) continue;
      e.append(hijo.nodeType ? hijo : document.createTextNode(String(hijo)));
    }
    return e;
  }

  // Fechas en formato "2026-12-19" usando la hora LOCAL del móvil (no UTC)
  function textoFecha(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function hoy() { return textoFecha(new Date()); }
  function aFecha(texto) {
    const [a, m, d] = texto.split("-").map(Number);
    return new Date(a, m - 1, d, 12); // a mediodía: así el cambio de hora no molesta
  }
  function sumarDias(texto, n) {
    const d = aFecha(texto);
    d.setDate(d.getDate() + n);
    return textoFecha(d);
  }
  function diasEntre(a, b) { return Math.round((aFecha(b) - aFecha(a)) / 86400000); }
  function lunesDe(texto) {
    const d = aFecha(texto);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return textoFecha(d);
  }

  function mezclar(lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];
  const sinTildes = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const palabras = (t) => t.trim().split(/\s+/).filter(Boolean);

  /* ================== 2. EL CURSO ================== */

  // Lee el texto de contenido.js y lo convierte en semanas, días, tarjetas y diálogos
  function leerCurso(texto) {
    const semanas = [];
    const dias = [];
    const tarjetas = new Map();
    let semana = null;
    let dia = null;
    let lineas = 0;
    let intervenciones = 0;
    let dialogos = 0;

    const trozos = (t) => {
      const p = t.split("|").map((s) => s.trim());
      if (p.length !== 3 || p.some((s) => !s)) throw new Error("Línea incompleta: " + t);
      return p;
    };

    for (const bruta of texto.split("\n")) {
      const linea = bruta.trim();
      if (!linea) continue;
      let m;
      if ((m = linea.match(/^## SEMANA (\d+) · (.+)$/))) {
        semana = { numero: Number(m[1]), titulo: m[2], dias: [] };
        semanas.push(semana);
      } else if ((m = linea.match(/^### (?:DÍA (\d+)|EXTRA) · (.+)$/))) {
        dia = {
          id: m[1] ? "dia-" + m[1] : "extra",
          numero: m[1] ? Number(m[1]) : null,
          titulo: m[2],
          semana: semana.numero,
          regla: "",
          elementos: [],
          dialogo: null
        };
        semana.dias.push(dia);
        dias.push(dia);
      } else if ((m = linea.match(/^Regla: (.+)$/))) {
        dia.regla = m[1];
      } else if ((m = linea.match(/^Diálogo: (.+)$/))) {
        dia.dialogo = { titulo: m[1], lineas: [] };
        dialogos++;
      } else if ((m = linea.match(/^([AB]) > (.+)$/))) {
        const [en, pron, es] = trozos(m[2]);
        dia.dialogo.lineas.push({ quien: m[1], en, pron, es });
        intervenciones++;
      } else if (linea.includes("|")) {
        const [en, pron, es] = trozos(linea);
        lineas++;
        // El identificador es el inglés exacto en minúsculas ("its" e "it's" son distintos)
        const id = en.toLowerCase();
        let t = tarjetas.get(id);
        if (!t) {
          t = { id, en, pron, es, significados: [es], dias: [], semana: semana.numero };
          tarjetas.set(id, t);
        } else if (!t.significados.includes(es)) {
          // Si se repite con otro significado, se juntan los dos
          const nuevo = t.significados.find((s) => es.includes(s));
          if (nuevo) t.significados[t.significados.indexOf(nuevo)] = es;
          else if (!t.significados.some((s) => s.includes(es))) t.significados.push(es);
          t.es = t.significados.join(" · ");
        }
        if (!t.dias.includes(dia.id)) t.dias.push(dia.id);
        if (!dia.elementos.includes(id)) dia.elementos.push(id);
      } else {
        throw new Error("Línea no reconocida: " + linea);
      }
    }
    for (const d of dias) d.bloques = partirEnBloques(d.elementos);
    return { semanas, dias, tarjetas, cuentas: { dias: dias.length, lineas, tarjetas: tarjetas.size, dialogos, intervenciones } };
  }

  // Reparte los elementos de un día en bloques de 6 a 8 (los días cortos, en uno)
  function partirEnBloques(lista) {
    const n = lista.length;
    if (!n) return [];
    let cuantos = Math.ceil(n / 8);
    if (cuantos > 1 && Math.floor(n / cuantos) < 6) cuantos--;
    const bloques = [];
    let i = 0;
    for (let b = 0; b < cuantos; b++) {
      const tam = Math.floor(n / cuantos) + (b < n % cuantos ? 1 : 0);
      bloques.push(lista.slice(i, i + tam));
      i += tam;
    }
    return bloques;
  }

  const CURSO = leerCurso(window.CURSO_TEXTO);
  const TARJETAS = CURSO.tarjetas;
  const DIAS = CURSO.dias;
  const DIA = Object.fromEntries(DIAS.map((d) => [d.id, d]));
  const tarjeta = (id) => TARJETAS.get(id);
  const nombreDia = (d) => (d.numero ? "Día " + d.numero : "Extra");
  const diasDeContenido = DIAS.filter((d) => d.numero);

  /* ========= 3. COMPARAR RESPUESTAS Y OPCIONES FALSAS ========= */

  // Formas equivalentes que se aceptan al escribir
  const CONTRACCIONES = {
    "i'm": "i am", "you're": "you are", "he's": "he is", "she's": "she is", "it's": "it is",
    "we're": "we are", "they're": "they are", "isn't": "is not", "aren't": "are not",
    "don't": "do not", "doesn't": "does not", "can't": "cannot", "what's": "what is",
    "that's": "that is", "there's": "there is", "i'll": "i will", "where's": "where is",
    "who's": "who is", "let's": "let us"
  };

  // Deja el inglés "limpio" para comparar: sin mayúsculas, puntuación ni espacios de más,
  // con el apóstrofo recto y las formas cortas desarrolladas (I'm = I am)
  function normalizarIngles(texto) {
    let t = texto.toLowerCase()
      .replace(/[’‘`´]/g, "'")
      .replace(/[-–—]/g, " ")
      .replace(/[.,!?¿¡;"“”…]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    t = t.split(" ").map((p) => CONTRACCIONES[p] || p).join(" ");
    return t.replace(/\bcan not\b/g, "cannot");
  }

  // Palabras que suenan igual (para no ponerlas juntas en "Escuchar y elegir")
  const HOMOFONOS = [
    ["its", "its"], ["youre", "your"], ["theyre", "their"], ["there", "their"],
    ["to", "two"], ["too", "two"], ["for", "four"], ["ate", "eight"], ["our", "hour"],
    ["write", "right"], ["sun", "son"], ["meat", "meet"], ["hear", "here"], ["no", "know"],
    ["won", "one"], ["buy", "by"], ["bye", "by"], ["sea", "see"], ["where", "wear"],
    ["whos", "whose"], ["read", "red"]
  ];
  const MAPA_HOMOFONOS = Object.fromEntries(HOMOFONOS);
  function sonido(texto) {
    return texto.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9: ]/g, " ")
      .split(/\s+/).filter(Boolean).map((p) => MAPA_HOMOFONOS[p] || p).join(" ");
  }

  // Significados: "estricto" quita solo marcas como "(forma corta)";
  // "partes" quita todo lo que va entre paréntesis y separa por / y ,
  const MARCAS = /\((forma corta|otra forma|informal|estados unidos)\)/gi;
  const significadoEstricto = (s) => s.replace(MARCAS, "").toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "").trim();
  const limpiarEs = (s) => sinTildes(s.toLowerCase()).replace(/[¿?¡!.,;:"]/g, " ").replace(/\s+/g, " ").trim();
  function partesSignificado(s) {
    return s.replace(/\([^)]*\)/g, " ").split(/[/,·]/).map(limpiarEs).filter(Boolean);
  }

  // ¿Serían a y b una opción "también correcta" la una de la otra?
  function seConfunden(a, b) {
    if (a.id === b.id) return true;
    if (normalizarIngles(a.en) === normalizarIngles(b.en)) return true;
    if (sonido(a.en) === sonido(b.en)) return true;
    if (limpiarEs(a.pron).replace(/ /g, "") === limpiarEs(b.pron).replace(/ /g, "")) return true;
    for (const sa of a.significados) {
      for (const sb of b.significados) {
        if (significadoEstricto(sa) === significadoEstricto(sb)) return true;
        const pa = partesSignificado(sa);
        const pb = partesSignificado(sb);
        if (pa.some((x) => pb.includes(x))) return true;
        const la = " " + limpiarEs(sa.replace(/\([^)]*\)/g, " ")) + " ";
        const lb = " " + limpiarEs(sb.replace(/\([^)]*\)/g, " ")) + " ";
        if (la.trim() && lb.trim() && (la.includes(lb) || lb.includes(la))) return true;
      }
    }
    return false;
  }

  // Respuestas que se aceptan al escribir: la propia y las que significan exactamente lo mismo
  const POR_SIGNIFICADO = new Map();
  for (const t of TARJETAS.values()) {
    for (const s of t.significados) {
      const clave = significadoEstricto(s);
      if (!POR_SIGNIFICADO.has(clave)) POR_SIGNIFICADO.set(clave, []);
      POR_SIGNIFICADO.get(clave).push(t.id);
    }
  }
  function respuestasValidas(id) {
    const t = tarjeta(id);
    const validas = new Set([normalizarIngles(t.en)]);
    for (const s of t.significados) {
      for (const otro of POR_SIGNIFICADO.get(significadoEstricto(s)) || []) validas.add(normalizarIngles(tarjeta(otro).en));
    }
    return validas;
  }
  function esCorrecta(id, escrito) {
    const n = normalizarIngles(escrito || "");
    return n.length > 0 && respuestasValidas(id).has(n);
  }

  // Tipo de elemento, para que las opciones falsas se parezcan
  function forma(texto) {
    const n = palabras(texto).length;
    return { tam: n === 1 ? 1 : n <= 3 ? 2 : 3, pregunta: /\?/.test(texto), numero: /^[\d.,:€ ]+$/.test(texto), largo: texto.length };
  }

  // 3 opciones falsas de la misma semana (mejor del mismo día) y parecidas en tipo y longitud.
  // Solo si no hay bastantes, se buscan en todo el curso.
  function opcionesFalsas(id, campo) {
    const t = tarjeta(id);
    const ft = forma(campo === "es" ? t.es : t.en);
    const elegidas = [];
    const grupos = [
      [...TARJETAS.values()].filter((c) => c.semana === t.semana || c.dias.some((d) => t.dias.includes(d))),
      [...TARJETAS.values()]
    ];
    for (const grupo of grupos) {
      if (elegidas.length >= 3) break;
      const candidatas = grupo
        .filter((c) => !seConfunden(t, c) && !elegidas.some((e) => seConfunden(e, c)))
        .map((c) => {
          const fc = forma(campo === "es" ? c.es : c.en);
          const mismoDia = c.dias.some((d) => t.dias.includes(d));
          const puntos = (fc.numero === ft.numero ? 0 : 12) + (fc.pregunta === ft.pregunta ? 0 : 8) +
            (fc.tam === ft.tam ? 0 : 4) + (mismoDia ? 0 : 6) +
            Math.abs(fc.largo - ft.largo) / 5 + Math.random() * 2;
          return { c, puntos };
        })
        .sort((a, b) => a.puntos - b.puntos);
      for (const { c } of candidatas) {
        if (elegidas.length >= 3) break;
        if (!elegidas.some((e) => seConfunden(e, c))) elegidas.push(c);
      }
    }
    return elegidas;
  }

  /* ================== 4. PROGRESO GUARDADO ================== */

  // Todas las claves empiezan por "ingles_" (la app de gastos usa el mismo dominio)
  const CLAVE = "ingles_progreso";
  const CLAVE_AVISO_ICONO = "ingles_aviso_icono";
  const INTERVALOS = [0, 1, 3, 7, 14, 30]; // días hasta el próximo repaso según la caja
  const MAX_REPASOS = 30;
  const RESPUESTAS_PARA_RACHA = 10;

  function progresoNuevo() {
    return {
      version: 1,
      tarjetas: {},   // id → { caja, proximo, subida, aciertos, fallos, desde }
      dias: {},       // id del día → { hechos: [bloques], completado, dialogo }
      racha: { actual: 0, mejor: 0, ultimoDia: null, protecciones: [] },
      actividad: {},  // fecha → respuestas ese día
      diaActual: null
    };
  }

  const esFecha = (t) => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t);

  function esProgresoValido(d) {
    if (!d || typeof d !== "object" || d.version !== 1) return false;
    if (!d.tarjetas || typeof d.tarjetas !== "object") return false;
    for (const t of Object.values(d.tarjetas)) {
      if (!t || !Number.isInteger(t.caja) || t.caja < 0 || t.caja > 5 || !esFecha(t.proximo)) return false;
    }
    if (d.dias && typeof d.dias !== "object") return false;
    if (d.racha && typeof d.racha !== "object") return false;
    return true;
  }

  // Rellena lo que falte y quita lo que ya no existe en el curso
  function completarProgreso(d) {
    const base = progresoNuevo();
    const p = Object.assign(base, d);
    p.racha = Object.assign(progresoNuevo().racha, d.racha || {});
    if (!Array.isArray(p.racha.protecciones)) p.racha.protecciones = [];
    p.dias = d.dias || {};
    p.actividad = d.actividad || {};
    const limpias = {};
    for (const [id, t] of Object.entries(d.tarjetas || {})) {
      if (TARJETAS.has(id)) limpias[id] = Object.assign({ subida: null, aciertos: 0, fallos: 0, desde: t.proximo }, t);
    }
    p.tarjetas = limpias;
    for (const e of Object.values(p.dias)) if (!Array.isArray(e.hechos)) e.hechos = [];
    if (p.diaActual && !DIA[p.diaActual]) p.diaActual = null;
    return p;
  }

  let sePuedeGuardar = true;
  function cargar() {
    try {
      const texto = localStorage.getItem(CLAVE);
      if (texto) {
        const d = JSON.parse(texto);
        if (esProgresoValido(d)) return completarProgreso(d);
      }
    } catch (error) {
      sePuedeGuardar = false;
    }
    return progresoNuevo();
  }

  let P = cargar();

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(P));
      sePuedeGuardar = true;
    } catch (error) {
      if (sePuedeGuardar) mostrarAviso("No se ha podido guardar. Revisa que no estés en modo privado.");
      sePuedeGuardar = false;
    }
  }

  // Pide al navegador que no borre los datos por falta de espacio
  function pedirGuardadoPersistente() {
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } catch (error) { /* no pasa nada */ }
  }

  // ----- Cajas de repaso (sistema de Leitner) -----
  function estado(id) { return P.tarjetas[id] || null; }

  function introducir(id) {
    if (!P.tarjetas[id]) {
      P.tarjetas[id] = { caja: 0, proximo: hoy(), subida: null, aciertos: 0, fallos: 0, desde: hoy() };
    }
  }

  // Apunta un acierto o un fallo y mueve la tarjeta de caja
  function responder(id, acierto) {
    introducir(id);
    const t = P.tarjetas[id];
    const d = hoy();
    if (acierto) {
      t.aciertos++;
      // Como mucho sube una caja al día
      if (t.subida !== d) {
        t.caja = Math.min(5, t.caja + 1);
        t.subida = d;
        t.proximo = sumarDias(d, INTERVALOS[t.caja]);
      }
    } else {
      t.fallos++;
      t.caja = 1;
      t.subida = d;
      t.proximo = sumarDias(d, INTERVALOS[1]);
    }
    P.actividad[d] = (P.actividad[d] || 0) + 1;
    if (P.actividad[d] === RESPUESTAS_PARA_RACHA) actualizarRacha(d);
    guardar();
  }

  function pendientes() {
    const d = hoy();
    return Object.entries(P.tarjetas)
      .filter(([, t]) => t.proximo <= d)
      .sort((a, b) => a[1].proximo.localeCompare(b[1].proximo) || a[1].caja - b[1].caja)
      .map(([id]) => id);
  }

  // ----- Racha (amable: se protege sola un día por semana) -----
  function diasSinHacer(desde, hasta) {
    const lista = [];
    for (let i = 1; i < diasEntre(desde, hasta); i++) lista.push(sumarDias(desde, i));
    return lista;
  }
  function semanasParaProteger(huecos) {
    const usadas = [];
    for (const dia of huecos) {
      const semana = lunesDe(dia);
      if (P.racha.protecciones.includes(semana) || usadas.includes(semana)) return null;
      usadas.push(semana);
    }
    return usadas;
  }
  function actualizarRacha(d) {
    const r = P.racha;
    if (r.ultimoDia === d) return;
    if (!r.ultimoDia) {
      r.actual = 1;
    } else {
      const huecos = diasSinHacer(r.ultimoDia, d);
      if (!huecos.length) {
        r.actual++;
      } else {
        const semanas = semanasParaProteger(huecos);
        if (semanas) {
          r.protecciones.push(...semanas);
          r.actual++;
        } else {
          r.actual = 1;
        }
      }
    }
    r.mejor = Math.max(r.mejor, r.actual);
    r.ultimoDia = d;
  }
  // La racha que se ve hoy (sin tocar nada guardado)
  function rachaVisible() {
    const r = P.racha;
    if (!r.ultimoDia) return { dias: 0, protegida: false };
    const d = hoy();
    if (diasEntre(r.ultimoDia, d) <= 1) return { dias: r.actual, protegida: false };
    const huecos = diasSinHacer(r.ultimoDia, d);
    return semanasParaProteger(huecos) ? { dias: r.actual, protegida: true } : { dias: 0, protegida: false };
  }
  const respuestasHoy = () => P.actividad[hoy()] || 0;

  // ----- Días y bloques -----
  function estadoDia(dia) {
    const e = P.dias[dia.id] || { hechos: [], completado: null, dialogo: null };
    const hechos = dia.bloques.filter((_, i) => e.hechos.includes(i)).length;
    return { hechos, total: dia.bloques.length, completado: e.completado, dialogo: e.dialogo };
  }
  function datosDia(dia) {
    if (!P.dias[dia.id]) P.dias[dia.id] = { hechos: [], completado: null, dialogo: null };
    return P.dias[dia.id];
  }
  function revisarCompletado(dia) {
    const e = datosDia(dia);
    const bloquesHechos = dia.bloques.every((_, i) => e.hechos.includes(i));
    const dialogoHecho = !dia.dialogo || Boolean(e.dialogo);
    if (bloquesHechos && dialogoHecho && !e.completado) e.completado = hoy();
  }
  function marcarBloque(dia, b) {
    const e = datosDia(dia);
    if (!e.hechos.includes(b)) e.hechos.push(b);
    revisarCompletado(dia);
    guardar();
  }
  function marcarDialogo(dia) {
    datosDia(dia).dialogo = hoy();
    revisarCompletado(dia);
    guardar();
  }
  function siguienteBloque(dia) {
    const e = P.dias[dia.id];
    for (let i = 0; i < dia.bloques.length; i++) if (!e || !e.hechos.includes(i)) return i;
    return null;
  }
  const diaHecho = (dia) => Boolean(P.dias[dia.id] && P.dias[dia.id].completado);

  // El día que toca: el que estabas haciendo, o el siguiente sin terminar
  function siguienteDia() {
    const actual = P.diaActual ? DIA[P.diaActual] : null;
    if (actual && !diaHecho(actual)) return actual;
    const desde = actual ? DIAS.indexOf(actual) : -1;
    return DIAS.slice(desde + 1).find((d) => !diaHecho(d)) || DIAS.find((d) => !diaHecho(d)) || null;
  }
  const diasCompletados = () => diasDeContenido.filter(diaHecho).length;

  // ----- Copia de seguridad -----
  const PREFIJO_COPIA = "INGLES1:";
  function exportar() {
    const bytes = new TextEncoder().encode(JSON.stringify(P));
    let binario = "";
    bytes.forEach((b) => { binario += String.fromCharCode(b); });
    return PREFIJO_COPIA + btoa(binario);
  }
  function leerCopia(texto) {
    const limpio = String(texto || "").replace(/\s+/g, "");
    if (!limpio.startsWith(PREFIJO_COPIA)) throw new Error("Ese texto no es una copia de esta app. Debe empezar por " + PREFIJO_COPIA);
    let datos;
    try {
      const binario = atob(limpio.slice(PREFIJO_COPIA.length));
      const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
      datos = JSON.parse(new TextDecoder().decode(bytes));
    } catch (error) {
      throw new Error("El texto está incompleto o dañado. Cópialo otra vez entero.");
    }
    if (!esProgresoValido(datos)) throw new Error("El texto no tiene un progreso válido.");
    return completarProgreso(datos);
  }

  /* ================== 5. AUDIO ================== */

  const Voz = {
    hay: "speechSynthesis" in window && "SpeechSynthesisUtterance" in window,
    voz: null,
    cargadas: false,
    sinIngles: false,
    ayudaMostrada: false
  };

  function elegirVoz() {
    if (!Voz.hay) return;
    const voces = speechSynthesis.getVoices();
    if (!voces.length) return;
    Voz.cargadas = true;
    const ingles = voces.filter((v) => /^en[-_]/i.test(v.lang));
    const primero = (lista) => lista.find((v) => v.localService) || lista[0];
    Voz.voz = primero(ingles.filter((v) => /GB/i.test(v.lang))) ||
      primero(ingles.filter((v) => /US/i.test(v.lang))) || primero(ingles) || null;
    Voz.sinIngles = !Voz.voz;
    pintarAvisos();
  }
  if (Voz.hay) {
    elegirVoz();
    try { speechSynthesis.addEventListener("voiceschanged", elegirVoz); } catch (e) { speechSynthesis.onvoiceschanged = elegirVoz; }
  }
  // Se puede usar audio si hay voz del navegador (y no sabemos que falte el inglés)
  const audioUsable = () => Voz.hay && !Voz.sinIngles;

  function textoParaVoz(t) { return t.replace(/\.\.\./g, " ").replace(/\s+/g, " ").trim(); }

  // Habla en inglés. Siempre se llama desde un toque (el iPhone lo exige)
  function hablar(texto, despacio) {
    if (!audioUsable()) {
      mostrarAviso("Este móvil no tiene voz en inglés. La app funciona igual, sin audio.");
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(textoParaVoz(texto));
      if (Voz.voz) { u.voice = Voz.voz; u.lang = Voz.voz.lang; } else { u.lang = "en-GB"; }
      u.rate = despacio ? 0.65 : 0.95;
      let empezo = false;
      u.onstart = () => { empezo = true; };
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      setTimeout(() => {
        if (!empezo && !speechSynthesis.speaking && !Voz.ayudaMostrada) {
          Voz.ayudaMostrada = true;
          mostrarAviso("¿No se oye nada?", { texto: "Ayuda", hacer: abrirAyudaAudio });
        }
      }, 2500);
    } catch (error) {
      mostrarAviso("No se ha podido reproducir el audio.");
    }
  }

  /* ================== 6. PANTALLAS ================== */

  const ICONOS = {
    altavoz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    lento: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    atras: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cerrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    bien: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    mal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    racha: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8.5 14.5l2.2 2.2 4.8-4.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  // Botones de escuchar normal y despacio
  function botonesAudio(texto, grande) {
    return h("div", { class: "audio" + (grande ? " audio-grande" : "") },
      h("button", {
        class: "boton-audio", type: "button", "aria-label": "Escuchar: " + texto,
        onclick: (ev) => { ev.stopPropagation(); hablar(texto, false); }
      }, h("span", { class: "icono", svg: ICONOS.altavoz }), h("span", { text: "Escuchar" })),
      h("button", {
        class: "boton-audio", type: "button", "aria-label": "Escuchar despacio: " + texto,
        onclick: (ev) => { ev.stopPropagation(); hablar(texto, true); }
      }, h("span", { class: "icono", svg: ICONOS.lento }), h("span", { text: "Despacio" }))
    );
  }

  // Bloque de un elemento: inglés + pronunciación + significado (+ audio)
  function fichaElemento(t, opciones) {
    const o = opciones || {};
    return h("div", { class: "ficha" + (o.grande ? " ficha-grande" : "") },
      h("div", { class: "ficha-textos" },
        h("p", { class: "en", lang: "en", text: t.en }),
        h("p", { class: "pron" }, h("span", { class: "etiqueta-pron", text: "Se dice " }), t.pron),
        h("p", { class: "es", text: t.es }),
        o.extra || null
      ),
      o.sinAudio ? null : botonesAudio(t.en, o.grande)
    );
  }

  // Aviso flotante, con botón opcional
  let temporizadorAviso = null;
  function mostrarAviso(texto, accion) {
    const aviso = $("#aviso");
    aviso.replaceChildren(h("span", { text: texto }));
    if (accion) {
      aviso.append(h("button", {
        class: "aviso-accion", type: "button",
        onclick: () => { aviso.classList.remove("visible"); accion.hacer(); }
      }, accion.texto));
    }
    aviso.classList.toggle("con-accion", Boolean(accion));
    aviso.classList.add("visible");
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => aviso.classList.remove("visible"), accion ? 6000 : 3000);
  }

  // Ventana de ayuda
  function abrirModal(titulo, contenido) {
    const fondo = h("div", { class: "modal-fondo", onclick: (ev) => { if (ev.target === fondo) cerrar(); } });
    const cerrar = () => fondo.remove();
    fondo.append(h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": titulo },
      h("h2", { text: titulo }),
      contenido,
      h("button", { class: "boton primario ancho", type: "button", onclick: cerrar }, "Entendido")
    ));
    document.body.append(fondo);
    $("button", fondo).focus();
  }
  function abrirAyudaAudio() {
    abrirModal("Si no se oye nada", h("ol", { class: "lista-pasos" },
      h("li", { text: "Sube el volumen con los botones del lateral." }),
      h("li", { text: "Quita el modo silencio del iPhone (el interruptor o el botón de Acción del lateral)." }),
      h("li", { text: "Si sigue sin sonar, en Ajustes > Accesibilidad > Contenido leído > Voces, descarga una voz en inglés." }),
      h("li", { text: "Toca otra vez «Escuchar»: el iPhone solo deja sonar el audio después de un toque." })
    ));
  }
  function abrirAyudaIcono() {
    abrirModal("Úsala desde el icono", h("div", {},
      h("p", { text: "En el iPhone, Safari y el icono de la pantalla de inicio guardan tu progreso por separado. Para no perder nada, empieza ya a usarla siempre desde el icono." }),
      h("ol", { class: "lista-pasos" },
        h("li", { text: "Abre esta página en Safari." }),
        h("li", { text: "Toca el botón Compartir (el cuadrado con la flecha hacia arriba)." }),
        h("li", { text: "Elige «Añadir a pantalla de inicio» y pulsa «Añadir»." }),
        h("li", { text: "Abre la app desde el nuevo icono." })
      )
    ));
  }

  const enPantallaDeInicio = () =>
    (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;

  // Avisos de arriba (icono, audio, guardado)
  function pintarAvisos() {
    const caja = $("#avisos");
    if (!caja) return;
    caja.replaceChildren();
    let ocultoIcono = false;
    try { ocultoIcono = localStorage.getItem(CLAVE_AVISO_ICONO) === "1"; } catch (e) { /* nada */ }
    if (!enPantallaDeInicio() && !ocultoIcono) {
      caja.append(h("div", { class: "banda" },
        h("p", {}, h("strong", { text: "Consejo: " }), "úsala desde un icono en tu pantalla de inicio. Safari y el icono guardan el progreso por separado."),
        h("div", { class: "banda-botones" },
          h("button", { class: "boton pequeno", type: "button", onclick: abrirAyudaIcono }, "Cómo se hace"),
          h("button", {
            class: "boton pequeno texto", type: "button",
            onclick: () => { try { localStorage.setItem(CLAVE_AVISO_ICONO, "1"); } catch (e) { /* nada */ } pintarAvisos(); }
          }, "Ocultar")
        )
      ));
    }
    if (!audioUsable()) {
      caja.append(h("div", { class: "banda" },
        h("p", { text: "Este navegador no tiene voz en inglés, así que no habrá audio. Todo lo demás funciona igual." })
      ));
    }
    if (!sePuedeGuardar) {
      caja.append(h("div", { class: "banda aviso-mal" },
        h("p", { text: "Este navegador no deja guardar datos (¿modo privado?). Tu progreso se perderá al cerrar." })
      ));
    }
  }

  // ----- Navegación por pestañas -----
  let vistaActual = "hoy";
  function irA(vista) {
    vistaActual = vista;
    for (const v of ["hoy", "curso", "buscar", "progreso"]) {
      $("#vista-" + v).hidden = v !== vista;
      const boton = $('#barra [data-vista="' + v + '"]');
      boton.classList.toggle("activa", v === vista);
      if (v === vista) boton.setAttribute("aria-current", "page"); else boton.removeAttribute("aria-current");
    }
    pintarVista();
    window.scrollTo(0, 0);
  }
  function pintarVista() {
    if (vistaActual === "hoy") pintarHoy();
    if (vistaActual === "curso") pintarCurso();
    if (vistaActual === "buscar") pintarBuscar();
    if (vistaActual === "progreso") pintarProgreso();
  }

  // ----- Pantallas a pantalla completa (día, sesión, diálogo) -----
  const pila = [];
  function abrirPantalla(pintar) {
    pila.push(pintar);
    mostrarPantalla();
  }
  function mostrarPantalla() {
    const capa = $("#pantalla");
    const pintar = pila[pila.length - 1];
    if (!pintar) {
      capa.hidden = true;
      capa.replaceChildren();
      document.body.classList.remove("con-pantalla");
      pintarVista();
      return;
    }
    document.body.classList.add("con-pantalla");
    capa.hidden = false;
    capa.replaceChildren(pintar());
    capa.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function cerrarPantalla() {
    pila.pop();
    mostrarPantalla();
  }
  function repintarPantalla(contenido) {
    const capa = $("#pantalla");
    capa.replaceChildren(contenido);
    capa.scrollTop = 0;
  }

  function cabecera(titulo, alVolver, textoVolver, extra) {
    return h("header", { class: "cabecera-pantalla" },
      h("button", { class: "boton-icono", type: "button", "aria-label": textoVolver || "Volver", onclick: alVolver },
        h("span", { class: "icono", svg: ICONOS.atras })),
      h("h1", { class: "titulo-pantalla", text: titulo }),
      extra || h("span", { class: "hueco" })
    );
  }

  // ---------- HOY ----------
  function pintarHoy() {
    const v = $("#vista-hoy");
    const repasos = pendientes();
    const dia = siguienteDia();
    const racha = rachaVisible();
    const fechaTexto = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
    const fecha = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);

    let plan;
    if (dia) {
      const b = siguienteBloque(dia);
      const detalle = dia.bloques.length > 1 && b !== null ? " · parte " + (b + 1) + " de " + dia.bloques.length
        : dia.dialogo && !dia.bloques.length ? " · diálogo" : "";
      plan = nombreDia(dia) + ": " + dia.titulo + detalle;
    } else {
      plan = "Has terminado el curso. ¡Enhorabuena!";
    }
    const cuantosRepasos = Math.min(repasos.length, MAX_REPASOS);

    v.replaceChildren(
      h("header", { class: "cabecera" },
        h("p", { class: "fecha", text: fecha }),
        h("h1", { text: "Hoy" })
      ),
      h("div", { id: "avisos" }),
      h("section", { class: "tarjeta tarjeta-principal" },
        h("p", { class: "sobretitulo", text: "Tu sesión de hoy" }),
        h("ul", { class: "plan" },
          cuantosRepasos
            ? h("li", {}, h("span", { class: "plan-num", text: String(cuantosRepasos) }), cuantosRepasos === 1 ? " repaso" : " repasos")
            : h("li", { class: "plan-suave", text: "Sin repasos pendientes" }),
          h("li", { text: plan })
        ),
        repasos.length > MAX_REPASOS
          ? h("p", { class: "nota", text: "Hoy repasas " + MAX_REPASOS + ". Los demás se quedan para la próxima sesión." })
          : null,
        h("button", { class: "boton primario grande ancho", type: "button", onclick: empezarSesionDeHoy }, "Empezar sesión de hoy"),
        h("p", { class: "nota", text: "Unos 10-15 minutos. Puedes parar cuando quieras." })
      ),
      h("section", { class: "cifras" },
        cifra(String(racha.dias), racha.dias === 1 ? "día seguido" : "días seguidos", racha.protegida ? "Protegida" : null),
        cifra(String(repasos.length), "repasos pendientes"),
        cifra(diasCompletados() + "/28", "días hechos")
      ),
      h("div", { class: "barra-avance", role: "progressbar", "aria-label": "Avance del curso", "aria-valuemin": "0", "aria-valuemax": "28", "aria-valuenow": String(diasCompletados()) },
        h("span", { style: "width:" + (diasCompletados() / 28 * 100) + "%" })),
      h("button", { class: "tarjeta atajo", type: "button", onclick: () => { irA("curso"); setTimeout(() => irASemana(4), 0); } },
        h("span", { class: "atajo-etiqueta", text: "Atajo" }),
        h("span", { class: "atajo-titulo", text: "Semana 4 · Inglés para el trabajo" }),
        h("span", { class: "atajo-texto", text: "Bar, tienda, precios, direcciones y cobrar" }),
        h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })
      )
    );
    pintarAvisos();
  }

  function cifra(valor, etiqueta, insignia) {
    return h("div", { class: "cifra" },
      h("span", { class: "cifra-valor", text: valor }),
      h("span", { class: "cifra-etiqueta", text: etiqueta }),
      insignia ? h("span", { class: "insignia", text: insignia }) : null
    );
  }

  // ---------- CURSO ----------
  function pintarCurso() {
    const v = $("#vista-curso");
    v.replaceChildren(
      h("header", { class: "cabecera" },
        h("h1", { text: "Curso" }),
        h("p", { class: "subtitulo", text: "28 días de A2 a B1. Todos abiertos: empieza por donde quieras." })
      ),
      ...CURSO.semanas.map((s) => h("section", { class: "semana", id: "semana-" + s.numero },
        h("h2", { class: "semana-titulo" },
          h("span", { class: "semana-num", text: "Semana " + s.numero }),
          h("span", { text: s.titulo })
        ),
        h("ul", { class: "lista-dias" }, s.dias.map(filaDia))
      ))
    );
  }

  function irASemana(n) {
    const s = document.getElementById("semana-" + n);
    if (s) s.scrollIntoView({ behavior: "auto", block: "start" });
  }

  function textoEstadoDia(dia) {
    const e = estadoDia(dia);
    if (e.completado) return { texto: "Hecho", clase: "hecho" };
    if (e.hechos > 0) return { texto: "Parte " + e.hechos + " de " + e.total, clase: "en-curso" };
    return { texto: "", clase: "" };
  }

  function filaDia(dia) {
    const estadoTexto = textoEstadoDia(dia);
    const cuantos = dia.elementos.length
      ? dia.elementos.length + " elementos"
      : dia.dialogo ? "Diálogo · " + dia.dialogo.lineas.length + " frases" : "";
    return h("li", {},
      h("button", { class: "fila-dia " + estadoTexto.clase, type: "button", onclick: () => abrirDia(dia) },
        h("span", { class: "dia-num", "aria-hidden": "true" },
          estadoTexto.clase === "hecho" ? h("span", { class: "icono", svg: ICONOS.bien }) : (dia.numero || "+")),
        h("span", { class: "dia-textos" },
          h("span", { class: "dia-nombre", text: nombreDia(dia) + " · " + dia.titulo }),
          h("span", { class: "dia-detalle", text: cuantos + (estadoTexto.texto ? " · " + estadoTexto.texto : "") })
        ),
        h("span", { class: "flecha", "aria-hidden": "true", text: "›" })
      )
    );
  }

  // ---------- UN DÍA ----------
  function abrirDia(dia) {
    abrirPantalla(() => pintarDia(dia));
  }

  function pintarDia(dia) {
    const e = estadoDia(dia);
    const b = siguienteBloque(dia);
    const acciones = [];
    if (dia.bloques.length) {
      if (b !== null) {
        acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => empezarLeccion(dia, b) },
          e.hechos ? "Seguir: parte " + (b + 1) + " de " + e.total : "Empezar la lección"));
      } else {
        acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => empezarRepasoDia(dia) }, "Practicar este día otra vez"));
      }
    }
    if (dia.dialogo) {
      acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => abrirDialogo(dia) }, "Practicar el diálogo"));
      acciones.push(h("button", { class: "boton secundario ancho", type: "button", onclick: () => empezarRepasoSemana(dia.semana) }, "Repasar las frases de la semana " + dia.semana));
    }

    return h("div", { class: "pagina" },
      cabecera(nombreDia(dia), cerrarPantalla, "Volver al curso"),
      h("h2", { class: "titulo-dia", text: dia.titulo }),
      e.completado ? h("p", { class: "estado-dia hecho" }, h("span", { class: "icono", svg: ICONOS.bien }), "Día hecho") : null,
      h("section", { class: "regla" },
        h("p", { class: "sobretitulo", text: "La regla del día" }),
        h("p", { text: dia.regla })
      ),
      h("div", { class: "acciones" }, acciones),
      dia.bloques.length > 1 ? h("section", {},
        h("h3", { class: "seccion-titulo", text: "Partes" }),
        h("ul", { class: "lista-bloques" }, dia.bloques.map((ids, i) => {
          const hecha = P.dias[dia.id] && P.dias[dia.id].hechos.includes(i);
          return h("li", {},
            h("button", { class: "fila-bloque" + (hecha ? " hecho" : ""), type: "button", onclick: () => empezarLeccion(dia, i) },
              h("span", { class: "bloque-estado", "aria-hidden": "true" }, hecha ? h("span", { class: "icono", svg: ICONOS.bien }) : String(i + 1)),
              h("span", { class: "bloque-texto", text: "Parte " + (i + 1) + ": " + ids.map((id) => tarjeta(id).en).slice(0, 3).join(", ") + "…" }),
              h("span", { class: "visually-hidden", text: hecha ? " (hecha)" : "" })
            ));
        }))
      ) : null,
      dia.elementos.length ? h("section", {},
        h("h3", { class: "seccion-titulo", text: "Todo lo de este día" }),
        h("ul", { class: "lista-fichas" }, dia.elementos.map((id) => h("li", {}, fichaElemento(tarjeta(id)))))
      ) : null,
      dia.dialogo ? h("section", {},
        h("h3", { class: "seccion-titulo", text: "Diálogo: " + dia.dialogo.titulo }),
        h("ul", { class: "lista-fichas" }, dia.dialogo.lineas.map((l) => h("li", {},
          fichaElemento(l, { extra: h("p", { class: "quien", text: "Habla " + l.quien }) }))))
      ) : null
    );
  }

  // ---------- BUSCAR ----------
  let textoBusqueda = "";
  const limpiarBusqueda = (t) => sinTildes(t.toLowerCase()).replace(/[’‘]/g, "'").replace(/[¿?¡!.,;:"]/g, " ").replace(/\s+/g, " ").trim();
  const INDICE = [
    ...[...TARJETAS.values()].map((t) => ({ t, donde: t.dias.map((d) => nombreDia(DIA[d])).join(", ") })),
    ...DIAS.filter((d) => d.dialogo).flatMap((d) => d.dialogo.lineas.map((l) => ({ t: l, donde: nombreDia(d) + " · diálogo" })))
  ].map((r) => Object.assign(r, { en: limpiarBusqueda(r.t.en), es: limpiarBusqueda(r.t.es), pron: limpiarBusqueda(r.t.pron) }));

  function buscar(texto) {
    const q = limpiarBusqueda(texto);
    if (!q) return [];
    return INDICE
      .map((r) => {
        let puntos = -1;
        if (r.en === q || r.es === q) puntos = 0;
        else if (r.en.startsWith(q) || r.es.startsWith(q)) puntos = 1;
        else if ((" " + r.en).includes(" " + q) || (" " + r.es).includes(" " + q)) puntos = 2;
        else if (r.en.includes(q) || r.es.includes(q) || r.pron.includes(q)) puntos = 3;
        return { r, puntos };
      })
      .filter((x) => x.puntos >= 0)
      .sort((a, b) => a.puntos - b.puntos || a.r.en.length - b.r.en.length)
      .map((x) => x.r);
  }

  function pintarBuscar() {
    const v = $("#vista-buscar");
    if (!v.firstChild) {
      const campo = h("input", {
        id: "campo-buscar", type: "search", class: "campo", placeholder: "Escribe en inglés o en español",
        autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "search",
        "aria-label": "Buscar en todo el curso"
      });
      campo.addEventListener("input", () => { textoBusqueda = campo.value; pintarResultados(); });
      v.append(
        h("header", { class: "cabecera" }, h("h1", { text: "Buscar" })),
        h("div", { class: "buscador" }, campo),
        h("p", { id: "cuenta-resultados", class: "nota", "aria-live": "polite" }),
        h("ul", { id: "resultados", class: "lista-fichas" })
      );
    }
    pintarResultados();
  }

  function pintarResultados() {
    const lista = $("#resultados");
    const cuenta = $("#cuenta-resultados");
    const encontrados = buscar(textoBusqueda);
    if (!textoBusqueda.trim()) {
      cuenta.textContent = "Busca cualquier palabra o frase del curso, por ejemplo «frío», «hotel» o «how much».";
      lista.replaceChildren();
      return;
    }
    cuenta.textContent = encontrados.length
      ? encontrados.length + (encontrados.length === 1 ? " resultado" : " resultados") + (encontrados.length > 60 ? " (se ven los 60 primeros)" : "")
      : "No hay nada con «" + textoBusqueda.trim() + "». Prueba con otra palabra.";
    lista.replaceChildren(...encontrados.slice(0, 60).map((r) =>
      h("li", {}, fichaElemento(r.t, { extra: h("p", { class: "donde", text: r.donde }) }))));
  }

  // ---------- PROGRESO ----------
  function pintarProgreso() {
    const v = $("#vista-progreso");
    const racha = rachaVisible();
    const vistas = Object.values(P.tarjetas);
    const porCaja = [0, 0, 0, 0, 0, 0];
    vistas.forEach((t) => { porCaja[t.caja]++; });
    const sinEmpezar = TARJETAS.size - vistas.length;
    const maximo = Math.max(1, sinEmpezar, ...porCaja);
    const nombresCaja = ["Caja 0 · hoy", "Caja 1 · 1 día", "Caja 2 · 3 días", "Caja 3 · 7 días", "Caja 4 · 14 días", "Caja 5 · 30 días"];
    const dificiles = Object.entries(P.tarjetas)
      .filter(([, t]) => t.fallos > 0)
      .sort((a, b) => b[1].fallos - a[1].fallos || a[1].caja - b[1].caja || b[1].fallos / (b[1].aciertos + 1) - a[1].fallos / (a[1].aciertos + 1))
      .slice(0, 10);
    const faltan = Math.max(0, RESPUESTAS_PARA_RACHA - respuestasHoy());

    v.replaceChildren(
      h("header", { class: "cabecera" }, h("h1", { text: "Progreso" })),
      h("section", { class: "tarjeta racha" },
        h("span", { class: "icono racha-icono", svg: ICONOS.racha }),
        h("div", {},
          h("p", { class: "racha-num" }, h("strong", { text: String(racha.dias) }), racha.dias === 1 ? " día seguido" : " días seguidos"),
          h("p", { class: "nota", text: faltan
            ? "Hoy cuenta con " + RESPUESTAS_PARA_RACHA + " respuestas. Llevas " + respuestasHoy() + "."
            : "Hoy ya cuenta. ¡Bien hecho!" }),
          h("p", { class: "nota", text: "Si un día no puedes, la racha se protege sola una vez por semana. Mejor racha: " + P.racha.mejor + "." })
        )
      ),
      h("section", { class: "cifras" },
        cifra(diasCompletados() + "/28", "días hechos", diaHecho(DIA.extra) ? "+ Extra" : null),
        cifra(String(vistas.length), "elementos vistos"),
        cifra(String(TARJETAS.size), "en el curso")
      ),
      h("section", { class: "tarjeta" },
        h("h2", { class: "seccion-titulo", text: "Tus palabras en cada caja" }),
        h("p", { class: "nota", text: "Cada acierto sube una caja y el repaso se espacia más. Un fallo la devuelve a la caja 1." }),
        h("ul", { class: "cajas" },
          h("li", {}, h("span", { class: "caja-nombre", text: "Sin empezar" }),
            h("span", { class: "caja-barra" }, h("span", { style: "width:" + (sinEmpezar / maximo * 100) + "%" })),
            h("span", { class: "caja-num", text: String(sinEmpezar) })),
          ...porCaja.map((n, i) => h("li", { class: "caja-" + i },
            h("span", { class: "caja-nombre", text: nombresCaja[i] }),
            h("span", { class: "caja-barra" }, h("span", { style: "width:" + (n / maximo * 100) + "%" })),
            h("span", { class: "caja-num", text: String(n) })))
        )
      ),
      h("section", {},
        h("h2", { class: "seccion-titulo", text: "Tus 10 más difíciles" }),
        dificiles.length
          ? h("ul", { class: "lista-fichas" }, dificiles.map(([id, t]) => h("li", {},
            fichaElemento(tarjeta(id), { extra: h("p", { class: "donde", text: t.fallos + (t.fallos === 1 ? " fallo" : " fallos") + " · " + t.aciertos + (t.aciertos === 1 ? " acierto" : " aciertos") }) }))))
          : h("p", { class: "nota tarjeta", text: "Aquí verás las que más te cuesten. De momento, ninguna." })
      ),
      h("section", { class: "tarjeta" },
        h("h2", { class: "seccion-titulo", text: "Copia de seguridad" }),
        h("p", { class: "nota", text: "Guarda el texto en Notas o envíatelo. Con él puedes recuperar tu progreso en otro móvil o si se borra." }),
        h("button", { class: "boton secundario ancho", type: "button", onclick: copiarProgreso }, "Copiar mi progreso"),
        h("div", { id: "zona-copia" }),
        h("label", { class: "etiqueta-campo", for: "texto-recuperar", text: "Para recuperarlo, pega aquí el texto:" }),
        h("textarea", { id: "texto-recuperar", class: "campo area", rows: "3", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", placeholder: PREFIJO_COPIA + "…" }),
        h("p", { id: "error-recuperar", class: "error", role: "alert" }),
        h("button", { class: "boton secundario ancho", type: "button", onclick: recuperarProgreso }, "Recuperarlo")
      ),
      h("p", { class: "nota pie", text: "Tu progreso se guarda solo en este móvil. Sin cuentas, sin anuncios, sin pagos." })
    );
  }

  function copiarProgreso() {
    const texto = exportar();
    const zona = $("#zona-copia");
    const area = h("textarea", { class: "campo area", rows: "3", readonly: true, "aria-label": "Texto de tu copia de seguridad" });
    area.value = texto;
    zona.replaceChildren(area);
    const seleccionar = () => { area.focus(); area.select(); area.setSelectionRange(0, texto.length); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto)
        .then(() => mostrarAviso("Copiado. Pégalo en Notas para guardarlo."))
        .catch(() => { seleccionar(); mostrarAviso("Selecciona el texto y cópialo."); });
    } else {
      seleccionar();
      mostrarAviso("Selecciona el texto y cópialo.");
    }
  }

  function recuperarProgreso() {
    const error = $("#error-recuperar");
    error.textContent = "";
    let datos;
    try {
      datos = leerCopia($("#texto-recuperar").value);
    } catch (e) {
      error.textContent = e.message;
      return;
    }
    const cuantas = Object.keys(datos.tarjetas).length;
    if (!confirm("Vas a sustituir tu progreso actual por el de la copia (" + cuantas + " elementos vistos). ¿Seguir?")) return;
    P = datos;
    guardar();
    pintarProgreso();
    mostrarAviso("Progreso recuperado.");
  }

  /* ================== 7. SESIÓN DE ESTUDIO ================== */

  let S = null; // la sesión en marcha

  function empezarSesion(pasos, titulo) {
    pedirGuardadoPersistente();
    S = { pasos, i: 0, titulo, respuestas: 0, aciertos: 0, nuevas: new Set(), diasHechos: new Set() };
    abrirPantalla(pintarSesion);
    enfocarCampo();
  }

  // Elige qué ejercicio toca para repasar según la caja
  function modoRepaso(id) {
    const caja = estado(id) ? estado(id).caja : 0;
    const t = tarjeta(id);
    const reconocer = audioUsable() ? ["significado", "escuchar"] : ["significado"];
    const producir = palabras(t.en).length >= 3 ? ["ordenar", "escribir"] : ["escribir"];
    if (caja <= 1) return alAzar(reconocer);
    if (caja <= 3) return alAzar(reconocer.concat(producir));
    return alAzar(producir);
  }

  function pasosDeBloque(dia, b) {
    const ids = dia.bloques[b];
    const pasos = [{ t: "regla", dia, b }];
    ids.forEach((id, n) => pasos.push({ t: "presentar", id, n: n + 1, total: ids.length }));
    // Primero reconocer y después producir
    const reconocer = audioUsable() ? ["significado", "escuchar"] : ["significado"];
    mezclar(ids).forEach((id, n) => pasos.push({ t: "ejercicio", id, modo: reconocer[n % reconocer.length] }));
    mezclar(ids).forEach((id, n) => {
      const puedeOrdenar = palabras(tarjeta(id).en).length >= 3;
      pasos.push({ t: "ejercicio", id, modo: puedeOrdenar && n % 2 === 0 ? "ordenar" : "escribir" });
    });
    pasos.push({ t: "fin-bloque", dia, b });
    return pasos;
  }

  function empezarSesionDeHoy() {
    const repasos = pendientes().slice(0, MAX_REPASOS);
    const pasos = repasos.map((id) => ({ t: "ejercicio", id, modo: modoRepaso(id), repaso: true }));
    const dia = siguienteDia();
    if (dia) {
      const b = siguienteBloque(dia);
      if (b !== null) {
        P.diaActual = dia.id;
        guardar();
        pasos.push(...pasosDeBloque(dia, b));
      }
    }
    if (!pasos.length) {
      if (dia && dia.dialogo) {
        P.diaActual = dia.id;
        guardar();
        abrirDialogo(dia);
        return;
      }
      mostrarAviso("Hoy no tienes nada pendiente. Puedes repasar cualquier día desde Curso.");
      return;
    }
    empezarSesion(pasos, "Sesión de hoy");
  }

  function empezarLeccion(dia, b) {
    P.diaActual = dia.id;
    guardar();
    empezarSesion(pasosDeBloque(dia, b), nombreDia(dia));
  }

  function pasosDeRepaso(ids) {
    return mezclar(ids).map((id) => {
      introducir(id);
      return { t: "ejercicio", id, modo: modoRepaso(id) };
    });
  }
  function empezarRepasoDia(dia) {
    empezarSesion(pasosDeRepaso(dia.elementos), "Repaso · " + nombreDia(dia));
  }
  function empezarRepasoSemana(numero) {
    const ids = [...new Set(DIAS.filter((d) => d.semana === numero).flatMap((d) => d.elementos))];
    empezarSesion(pasosDeRepaso(mezclar(ids).slice(0, 20)), "Repaso · semana " + numero);
  }

  function salirDeSesion() {
    S = null;
    if (Voz.hay) speechSynthesis.cancel();
    cerrarPantalla();
  }

  function siguientePaso() {
    S.i++;
    repintarPantalla(pintarSesion());
    enfocarCampo();
  }

  // El teclado del iPhone solo sale si el campo se enfoca justo después de un toque
  function enfocarCampo() {
    const campo = $("#pantalla .campo-escribir");
    if (campo) campo.focus();
  }

  // Dibuja el paso actual de la sesión
  function pintarSesion() {
    while (S.i < S.pasos.length && S.pasos[S.i].t === "fin-bloque") {
      const paso = S.pasos[S.i];
      marcarBloque(paso.dia, paso.b);
      if (diaHecho(paso.dia)) S.diasHechos.add(paso.dia.id);
      S.i++;
    }
    if (S.i >= S.pasos.length) return pintarResumen();

    const paso = S.pasos[S.i];
    const total = S.pasos.filter((x) => x.t !== "fin-bloque").length;
    const hechos = S.pasos.slice(0, S.i).filter((x) => x.t !== "fin-bloque").length;
    const arriba = h("header", { class: "cabecera-sesion" },
      h("button", { class: "boton-icono", type: "button", "aria-label": "Salir (tu progreso queda guardado)", onclick: salirDeSesion },
        h("span", { class: "icono", svg: ICONOS.cerrar })),
      h("div", { class: "barra-avance sesion", role: "progressbar", "aria-label": "Avance de la sesión", "aria-valuemin": "0", "aria-valuemax": String(total), "aria-valuenow": String(hechos) },
        h("span", { style: "width:" + (hechos / total * 100) + "%" })),
      h("button", { class: "boton-icono pequeno-texto", type: "button", "aria-label": "Ayuda con el audio", onclick: abrirAyudaAudio }, "?")
    );
    let cuerpo;
    if (paso.t === "regla") cuerpo = pintarRegla(paso);
    else if (paso.t === "presentar") cuerpo = pintarPresentar(paso);
    else cuerpo = pintarEjercicio(paso);
    return h("div", { class: "pagina sesion" }, arriba, cuerpo);
  }

  function pintarRegla(paso) {
    const total = paso.dia.bloques.length;
    return h("div", { class: "contenido-sesion entrar" },
      h("p", { class: "sobretitulo", text: nombreDia(paso.dia) + (total > 1 ? " · parte " + (paso.b + 1) + " de " + total : "") }),
      h("h2", { class: "titulo-grande", text: paso.dia.titulo }),
      h("section", { class: "regla" },
        h("p", { class: "sobretitulo", text: "La regla" }),
        h("p", { text: paso.dia.regla })
      ),
      h("p", { class: "nota", text: "Vas a ver " + paso.dia.bloques[paso.b].length + " elementos nuevos y después practicarás con ellos." }),
      h("div", { class: "pie-sesion" },
        h("button", { class: "boton primario grande ancho", type: "button", onclick: siguientePaso }, "Empezar"))
    );
  }

  function pintarPresentar(paso) {
    const t = tarjeta(paso.id);
    introducir(paso.id);
    S.nuevas.add(paso.id);
    guardar();
    // Suena sola porque esta pantalla aparece justo después de un toque
    hablar(t.en, false);
    return h("div", { class: "contenido-sesion entrar" },
      h("p", { class: "sobretitulo", text: "Nuevo · " + paso.n + " de " + paso.total }),
      h("div", { class: "tarjeta" }, fichaElemento(t, { grande: true })),
      h("div", { class: "pie-sesion" },
        h("button", { class: "boton primario grande ancho", type: "button", onclick: siguientePaso }, paso.n === paso.total ? "A practicar" : "Siguiente"))
    );
  }

  // ----- Ejercicios -----
  function prepararEjercicio(paso) {
    if (paso.ex) return paso.ex;
    const t = tarjeta(paso.id);
    let modo = paso.modo;
    if (modo === "escuchar" && !audioUsable()) modo = "significado";
    if (modo === "ordenar" && palabras(t.en).length < 3) modo = "escribir";
    const ex = { modo, t };
    if (modo === "significado" || modo === "escuchar") {
      ex.opciones = mezclar([t, ...opcionesFalsas(t.id, modo === "significado" ? "es" : "en")]);
    }
    if (modo === "ordenar") {
      const fichas = palabras(t.en).map((p, i) => ({ p, i }));
      let mezcla = mezclar(fichas);
      for (let intento = 0; intento < 5 && mezcla.map((f) => f.p).join(" ") === t.en; intento++) mezcla = mezclar(fichas);
      ex.banco = mezcla;
      ex.elegidas = [];
    }
    paso.ex = ex;
    return ex;
  }

  function pintarEjercicio(paso) {
    const ex = prepararEjercicio(paso);
    const t = ex.t;
    const caja = h("div", { class: "contenido-sesion entrar", "data-id": t.id, "data-modo": ex.modo });
    const respuesta = h("div", { class: "zona-respuesta" });

    const titulo = {
      significado: "¿Qué significa?",
      escuchar: "Escucha y elige lo que oyes",
      ordenar: "Ordena la frase",
      escribir: "Escríbelo en inglés"
    }[ex.modo];
    caja.append(h("p", { class: "sobretitulo", text: (paso.repaso ? "Repaso · " : paso.otraVez ? "Otra vez · " : "") + titulo }));

    if (ex.modo === "significado") {
      caja.append(
        h("div", { class: "pregunta" },
          h("p", { class: "en grande", lang: "en", text: t.en }),
          h("p", { class: "pron" }, h("span", { class: "etiqueta-pron", text: "Se dice " }), t.pron),
          botonesAudio(t.en)
        ),
        h("div", { class: "opciones" }, ex.opciones.map((o) =>
          h("button", { class: "opcion", type: "button", "data-id": o.id, onclick: (ev) => corregir(paso, o.id === t.id, ev.currentTarget, respuesta) },
            h("span", { class: "opcion-texto", text: o.es })))),
        respuesta
      );
    } else if (ex.modo === "escuchar") {
      hablar(t.en, false);
      caja.append(
        h("div", { class: "pregunta" },
          h("button", { class: "boton-escuchar-grande", type: "button", "aria-label": "Escuchar otra vez", onclick: () => hablar(t.en, false) },
            h("span", { class: "icono", svg: ICONOS.altavoz })),
          h("button", { class: "boton pequeno texto", type: "button", onclick: () => hablar(t.en, true) }, "Escuchar despacio")
        ),
        h("div", { class: "opciones" }, ex.opciones.map((o) =>
          h("button", { class: "opcion", type: "button", "data-id": o.id, lang: "en", onclick: (ev) => corregir(paso, o.id === t.id, ev.currentTarget, respuesta) },
            h("span", { class: "opcion-texto", text: o.en }),
            h("span", { class: "opcion-detalle", text: o.pron + " · " + o.es })))),
        respuesta
      );
    } else if (ex.modo === "ordenar") {
      const frase = h("div", { class: "frase-ordenar", "aria-label": "Tu frase", "aria-live": "polite" });
      const banco = h("div", { class: "banco" });
      const comprobar = h("button", { class: "boton primario grande ancho", type: "button", disabled: true }, "Comprobar");
      const pintarFichas = () => {
        frase.replaceChildren(...(ex.elegidas.length ? ex.elegidas.map((f) =>
          h("button", { class: "ficha-palabra elegida", type: "button", lang: "en", onclick: () => {
            ex.elegidas = ex.elegidas.filter((x) => x !== f);
            pintarFichas();
          } }, f.p)) : [h("span", { class: "frase-vacia", text: "Toca las palabras en orden" })]));
        banco.replaceChildren(...ex.banco.map((f) => {
          const usada = ex.elegidas.includes(f);
          return h("button", {
            class: "ficha-palabra" + (usada ? " usada" : ""), type: "button", lang: "en", disabled: usada,
            "aria-hidden": usada ? "true" : null,
            onclick: () => { ex.elegidas.push(f); pintarFichas(); }
          }, f.p);
        }));
        comprobar.disabled = ex.elegidas.length !== ex.banco.length;
      };
      comprobar.addEventListener("click", () => {
        const escrito = ex.elegidas.map((f) => f.p).join(" ");
        frase.querySelectorAll("button").forEach((b) => { b.disabled = true; });
        banco.querySelectorAll("button").forEach((b) => { b.disabled = true; });
        comprobar.remove();
        corregir(paso, normalizarIngles(escrito) === normalizarIngles(t.en), null, respuesta, escrito);
      });
      pintarFichas();
      caja.append(
        h("div", { class: "pregunta" }, h("p", { class: "es grande", text: t.es })),
        frase, banco,
        h("div", { class: "pie-sesion" }, comprobar),
        respuesta
      );
    } else {
      const campo = h("input", {
        class: "campo campo-escribir", type: "text", lang: "en", "aria-label": "Tu respuesta en inglés",
        autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "done",
        placeholder: "Escribe aquí"
      });
      const botones = h("div", { class: "pie-sesion" });
      const enviar = (rendirse) => {
        const escrito = rendirse ? "" : campo.value;
        if (!rendirse && !escrito.trim()) { campo.focus(); return; }
        campo.disabled = true;
        campo.blur();
        botones.remove();
        corregir(paso, !rendirse && esCorrecta(t.id, escrito), null, respuesta, escrito);
      };
      campo.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); enviar(false); } });
      botones.append(
        h("button", { class: "boton primario grande ancho", type: "button", onclick: () => enviar(false) }, "Comprobar"),
        h("button", { class: "boton texto ancho", type: "button", onclick: () => enviar(true) }, "No lo sé")
      );
      caja.append(
        h("div", { class: "pregunta" }, h("p", { class: "es grande", text: t.es })),
        campo, botones, respuesta
      );
    }
    return caja;
  }

  // Corrige, guarda y enseña la respuesta (con pronunciación, significado y audio)
  function corregir(paso, acierto, botonElegido, zona, escrito) {
    const ex = paso.ex;
    const t = ex.t;
    responder(t.id, acierto);
    S.respuestas++;
    if (acierto) S.aciertos++;

    // Marca las opciones: la correcta y, si fallaste, la que elegiste
    const contenedor = zona.parentElement;
    contenedor.querySelectorAll(".opcion").forEach((b) => {
      b.disabled = true;
      if (b.dataset.id === t.id) {
        b.classList.add("correcta");
        b.prepend(h("span", { class: "marca", svg: ICONOS.bien, "aria-label": "Correcta" }));
      } else if (b === botonElegido) {
        b.classList.add("incorrecta");
        b.prepend(h("span", { class: "marca", svg: ICONOS.mal, "aria-label": "Tu respuesta" }));
      }
    });
    contenedor.classList.add("respondido");

    // Si fallas, se vuelve a preguntar más adelante en esta sesión
    if (!acierto) {
      let donde = Math.min(S.i + 4, S.pasos.length);
      const finBloque = S.pasos.findIndex((x, i) => i > S.i && x.t === "fin-bloque");
      if (finBloque !== -1) donde = Math.min(donde, finBloque);
      const modos = ["significado", "escribir"].concat(palabras(t.en).length >= 3 ? ["ordenar"] : []);
      S.pasos.splice(donde, 0, { t: "ejercicio", id: t.id, modo: alAzar(modos), otraVez: true });
    }

    let extra = null;
    if (acierto && escrito && normalizarIngles(escrito) !== normalizarIngles(t.en)) {
      extra = h("p", { class: "nota", text: "También vale. En esta lección se dice así:" });
    } else if (!acierto && escrito && escrito.trim()) {
      extra = h("p", { class: "nota" }, "Has escrito: ", h("span", { lang: "en", class: "tachado", text: escrito }));
    }

    zona.replaceChildren(
      h("div", { class: "correccion " + (acierto ? "bien" : "mal"), role: "status" },
        h("p", { class: "correccion-titulo" },
          h("span", { class: "marca", svg: acierto ? ICONOS.bien : ICONOS.mal }),
          acierto ? "¡Correcto!" : "Casi. La respuesta es:"),
        extra,
        fichaElemento(t),
        !acierto ? h("p", { class: "nota", text: "Te la volveré a preguntar en un momento." }) : null,
        h("button", { class: "boton primario grande ancho", type: "button", onclick: siguientePaso }, "Continuar")
      )
    );
    hablar(t.en, false);
    const continuar = $(".correccion .boton.primario", zona);
    zona.scrollIntoView({ block: "nearest" });
    continuar.focus({ preventScroll: true });
  }

  function pintarResumen() {
    const hoyCuenta = respuestasHoy() >= RESPUESTAS_PARA_RACHA;
    const racha = rachaVisible();
    const siguiente = siguienteDia();
    const diasNuevos = [...S.diasHechos].map((id) => DIA[id]);
    const acciones = [];
    if (siguiente && siguiente.dialogo && !siguiente.bloques.length) {
      acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pila.pop(); abrirDialogo(siguiente); } },
        "Practicar el diálogo del " + nombreDia(siguiente).toLowerCase()));
    } else if (siguiente && siguienteBloque(siguiente) !== null) {
      acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pila.pop(); empezarLeccion(siguiente, siguienteBloque(siguiente)); } },
        "Seguir aprendiendo"));
    }
    acciones.push(h("button", { class: "boton secundario grande ancho", type: "button", onclick: salirDeSesion }, "Terminar"));

    return h("div", { class: "pagina sesion" },
      h("div", { class: "contenido-sesion entrar resumen" },
        h("span", { class: "icono resumen-icono", svg: ICONOS.bien }),
        h("h2", { class: "titulo-grande", text: "Sesión terminada" }),
        h("section", { class: "cifras" },
          cifra(String(S.respuestas), "respuestas"),
          cifra(String(S.aciertos), "aciertos"),
          cifra(String(S.nuevas.size), "nuevas")
        ),
        diasNuevos.length ? h("p", { class: "nota destacada", text: "Has terminado: " + diasNuevos.map((d) => nombreDia(d) + " · " + d.titulo).join(", ") }) : null,
        h("p", { class: "nota", text: hoyCuenta
          ? "Hoy ya cuenta para tu racha: " + racha.dias + (racha.dias === 1 ? " día seguido." : " días seguidos.")
          : "Con " + (RESPUESTAS_PARA_RACHA - respuestasHoy()) + " respuestas más, hoy contará para tu racha." }),
        h("div", { class: "acciones" }, acciones)
      )
    );
  }

  /* ================== 8. DIÁLOGOS ================== */

  let D = null;
  function abrirDialogo(dia) {
    pedirGuardadoPersistente();
    D = { dia, rol: null, i: 0, ocultar: false, terminado: false, turno: 0 };
    abrirPantalla(pintarDialogo);
  }
  function repintarDialogo() { repintarPantalla(pintarDialogo()); }

  function pintarDialogo() {
    const dlg = D.dia.dialogo;
    const botonOcultar = h("button", {
      class: "boton pequeno texto", type: "button", "aria-pressed": D.ocultar ? "true" : "false",
      onclick: () => { D.ocultar = !D.ocultar; repintarDialogo(); }
    }, D.ocultar ? "Mostrar texto" : "Ocultar texto");
    const salir = () => { D = null; Voz.hay && speechSynthesis.cancel(); cerrarPantalla(); };
    const pagina = h("div", { class: "pagina dialogo" + (D.ocultar ? " texto-oculto" : "") },
      cabecera(nombreDia(D.dia) + " · Diálogo", salir, "Salir del diálogo", botonOcultar),
      h("h2", { class: "titulo-dia", text: dlg.titulo })
    );

    if (!D.rol) {
      pagina.append(
        h("p", { class: "nota", text: "Elige tu papel. La app dirá el otro y te dejará tiempo para decir el tuyo en voz alta." }),
        h("div", { class: "elegir-papel" }, ["A", "B"].map((rol) => {
          const primera = dlg.lineas.find((l) => l.quien === rol);
          return h("button", { class: "papel", type: "button", onclick: () => empezarDialogo(rol) },
            h("span", { class: "papel-nombre", text: "Soy " + rol }),
            h("span", { class: "papel-texto", lang: "en", text: primera.en }));
        })),
        h("h3", { class: "seccion-titulo", text: "El diálogo completo" }),
        h("ul", { class: "conversacion" }, dlg.lineas.map((l) => burbuja(l, false, false)))
      );
      return pagina;
    }

    const visibles = dlg.lineas.slice(0, D.i + 1);
    pagina.append(h("ul", { class: "conversacion" }, visibles.map((l, n) => burbuja(l, l.quien === D.rol, n === D.i && !D.terminado))));

    if (D.terminado) {
      pagina.append(h("div", { class: "tarjeta fin-dialogo" },
        h("p", { class: "correccion-titulo" }, h("span", { class: "marca", svg: ICONOS.bien }), "¡Diálogo terminado!"),
        h("p", { class: "nota", text: "Prueba ahora con el otro papel o con el texto oculto." }),
        h("div", { class: "acciones" },
          h("button", { class: "boton primario grande ancho", type: "button", onclick: () => empezarDialogo(D.rol === "A" ? "B" : "A") }, "Cambiar de papel"),
          h("button", { class: "boton secundario ancho", type: "button", onclick: () => empezarDialogo(D.rol) }, "Repetir"),
          h("button", { class: "boton texto ancho", type: "button", onclick: salir }, "Volver"))
      ));
    } else {
      const ultima = D.i >= dlg.lineas.length - 1;
      pagina.append(h("div", { class: "pie-sesion fijo" },
        h("button", { class: "boton primario grande ancho", type: "button", onclick: avanzarDialogo }, ultima ? "Terminar" : "Siguiente")));
    }
    return pagina;
  }

  function burbuja(l, mia, actual) {
    const li = h("li", { class: "burbuja " + (mia ? "mia" : "otra") + (actual ? " actual" : "") },
      h("p", { class: "quien", text: mia ? "Tú (" + l.quien + ")" : D && D.rol ? "La app (" + l.quien + ")" : "Habla " + l.quien }),
      h("p", { class: "en", lang: "en", text: l.en }),
      h("p", { class: "pron" }, h("span", { class: "etiqueta-pron", text: "Se dice " }), l.pron),
      h("p", { class: "oculto-aviso", "aria-hidden": "true", text: "• • •" }),
      h("p", { class: "es", text: l.es })
    );
    if (mia && actual) {
      // Tu turno: una barra de tiempo y después puedes escuchar cómo sonaba
      const tiempo = Math.min(9000, 2000 + palabras(l.en).length * 600);
      const escuchar = h("div", { class: "despues-turno", hidden: true }, h("p", { class: "nota", text: "Así sonaba:" }), botonesAudio(l.en));
      const listo = h("button", { class: "boton pequeno texto", type: "button" }, "Ya lo he dicho");
      const barra = h("div", { class: "barra-turno" }, h("span", { style: "animation-duration:" + tiempo + "ms" }));
      const turno = ++D.turno;
      const mostrar = () => { if (D && D.turno === turno) { escuchar.hidden = false; barra.remove(); listo.remove(); } };
      listo.addEventListener("click", mostrar);
      setTimeout(mostrar, tiempo);
      li.append(h("p", { class: "tu-turno", text: "Tu turno: dilo en voz alta" }), barra, listo, escuchar);
    } else {
      li.append(botonesAudio(l.en));
    }
    return li;
  }

  function hablarLineaActual() {
    const l = D.dia.dialogo.lineas[D.i];
    if (l && l.quien !== D.rol) hablar(l.en, false);
  }
  function empezarDialogo(rol) {
    D.rol = rol;
    D.i = 0;
    D.terminado = false;
    repintarDialogo();
    hablarLineaActual();
  }
  function avanzarDialogo() {
    if (D.i >= D.dia.dialogo.lineas.length - 1) {
      D.terminado = true;
      marcarDialogo(D.dia);
      repintarDialogo();
      return;
    }
    D.i++;
    repintarDialogo();
    hablarLineaActual();
    const ultima = $("#pantalla .burbuja.actual");
    if (ultima) ultima.scrollIntoView({ block: "center" });
  }

  /* ================== 9. ARRANQUE ================== */

  function arrancar() {
    // Comprobación del contenido: debe coincidir con los totales del encargo
    const esperado = window.CURSO_TOTALES || {};
    for (const [clave, valor] of Object.entries(esperado)) {
      if (CURSO.cuentas[clave] !== valor) console.warn("Contenido: " + clave + " = " + CURSO.cuentas[clave] + " (se esperaban " + valor + ")");
    }

    document.querySelectorAll("#barra [data-vista]").forEach((b) => {
      b.addEventListener("click", () => {
        if (pila.length) { pila.length = 0; S = null; D = null; mostrarPantalla(); }
        irA(b.dataset.vista);
      });
    });

    // Al volver a la app (por ejemplo, al día siguiente) se recalcula lo que toca
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !pila.length) pintarVista();
    });

    irA("hoy");

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").catch(() => { /* sin conexión no pasa nada */ });
    }
  }

  // Para comprobar la app desde la consola o las pruebas
  window.InglesApp = {
    CURSO, TARJETAS, DIAS, normalizarIngles, esCorrecta, respuestasValidas, opcionesFalsas, seConfunden,
    responder, pendientes, rachaVisible, exportar, leerCopia, hoy, sumarDias, partirEnBloques,
    progreso: () => P
  };

  arrancar();
})();
