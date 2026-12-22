/* =====================================================================
   INGLÉS B1 · lógica de la app
   Partes:
     1. Utilidades (crear elementos, fechas, mezclar)
     2. Leer el curso de contenido.js
     3. Comparar respuestas y elegir opciones falsas
     4. Guardar el progreso (cajas, días, racha, copia de seguridad)
     5. Audio (voz del móvil)
     6. Pantallas: Hoy, Curso, Buscar, Progreso
     7. Sesión de estudio (lección, ejercicios, pistas y repasos)
     8. Diálogos por papeles
     9. Situaciones
    10. Modo escuchar
    11. Celebraciones
    12. Sonidos difíciles y «¿Cuál has oído?»
    13. Arranque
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
        else if (clave === "svg") e.innerHTML = valor; // solo iconos y dibujos fijos de la app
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

  // Añade hijos saltándose los vacíos (append escribiría "null" en pantalla)
  function anadir(el, ...hijos) {
    for (const x of hijos.flat()) if (x !== null && x !== undefined && x !== false) el.append(x);
  }
  function poner(el, ...hijos) {
    el.replaceChildren();
    anadir(el, ...hijos);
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

  // Separa "inglés | pronunciación | significado"
  function trozos(linea) {
    const p = linea.split("|").map((s) => s.trim());
    if (p.length !== 3 || p.some((s) => !s)) throw new Error("Línea incompleta: " + linea);
    return p;
  }

  // Añade una tarjeta a un día o a un tema (si ya existe, se comparte)
  function anadirTarjeta(tarjetas, dia, [en, pron, es]) {
    // El identificador es el inglés exacto en minúsculas ("its" e "it's" son distintos)
    const id = en.toLowerCase();
    let t = tarjetas.get(id);
    if (!t) {
      t = { id, en, pron, es, significados: [es], dias: [], semana: dia.semana };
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
  }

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
        lineas++;
        anadirTarjeta(tarjetas, dia, trozos(linea));
      } else {
        throw new Error("Línea no reconocida: " + linea);
      }
    }
    for (const d of dias) d.bloques = partirEnBloques(d.elementos);
    return { semanas, dias, tarjetas, cuentas: { dias: dias.length, lineas, tarjetas: tarjetas.size, dialogos, intervenciones } };
  }

  // Lee frases.js: cada tema funciona como un día suelto, fuera de las semanas.
  // Sus tarjetas se suman a las del curso, así que también se repasan y se buscan.
  function leerTemas(texto, tarjetas) {
    const temas = [];
    let tema = null;
    let lineas = 0;
    for (const bruta of texto.split("\n")) {
      const linea = bruta.trim();
      if (!linea) continue;
      let m;
      if ((m = linea.match(/^## (\S+) · (\S+) · (.+)$/))) {
        tema = { id: "tema-" + m[1], tema: true, emoji: m[2], titulo: m[3], numero: null, semana: "frases", regla: "", elementos: [], dialogo: null };
        temas.push(tema);
      } else if ((m = linea.match(/^Regla: (.+)$/))) {
        tema.regla = m[1];
      } else {
        lineas++;
        anadirTarjeta(tarjetas, tema, trozos(linea));
      }
    }
    for (const t of temas) t.bloques = partirEnBloques(t.elementos);
    return { temas, cuentas: { temas: temas.length, lineas } };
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
  const FRASES = leerTemas(window.CURSO_FRASES || "", TARJETAS);
  const TEMAS = FRASES.temas;
  const DIA = Object.fromEntries(DIAS.concat(TEMAS).map((d) => [d.id, d]));
  const tarjeta = (id) => TARJETAS.get(id);
  const nombreDia = (d) => (d.tema ? "Frases" : d.numero ? "Día " + d.numero : "Extra");
  const diasDeContenido = DIAS.filter((d) => d.numero);
  const TOTAL_DIAS = diasDeContenido.length;

  // Dibujos (emoji) solo para las palabras que se pueden dibujar con claridad
  const DIBUJOS = window.CURSO_DIBUJOS || {};
  const dibujoDe = (item) => (item && item.id && DIBUJOS[item.id]) || "";
  // Ilustraciones propias (SVG): sustituyen al emoji donde existen
  const ILU = window.CURSO_ILUSTRACIONES || { palabras: {}, escenas: {} };
  const tieneIlustracion = (id) => Boolean(ILU.palabras[id]);
  const svgIlu = (dentro, ancho, alto) => '<svg class="ilu" viewBox="0 0 ' + ancho + " " + alto + '" aria-hidden="true" focusable="false">' + dentro + "</svg>";
  const ilustracion = (id, clase) => h("span", { class: clase || "dibujo-ilu", "aria-hidden": "true", svg: svgIlu(ILU.palabras[id], 96, 96) });
  // Grupos de dibujos que se parecen: no salen juntos como opciones de «¿Qué es?»
  const PARECIDOS = [["red wine", "bottle", "glass", "olive oil"], ["card", "card machine", "cash"], ["receipt", "price", "menu"],
    ["gift", "gift basket", "box"], ["i have breakfast", "i want a coffee", "cook"], ["upstairs", "downstairs"], ["table", "i go to bed"]];
  function opcionesDibujo(id) {
    const grupo = PARECIDOS.find((g) => g.includes(id)) || [];
    const candidatas = Object.keys(ILU.palabras).filter((x) => x !== id && !grupo.includes(x) && TARJETAS.has(x));
    // Primero las del mismo día, para que no sea demasiado fácil
    const dia = (x) => (TARJETAS.get(x).dias || [])[0];
    const mismoDia = mezclar(candidatas.filter((x) => dia(x) && dia(x) === dia(id)));
    const resto = mezclar(candidatas.filter((x) => !mismoDia.includes(x)));
    const elegidas = [];
    for (const x of mismoDia.concat(resto)) {
      if (elegidas.length === 3) break;
      const g = PARECIDOS.find((gr) => gr.includes(x));
      if (g && elegidas.some((e) => g.includes(e))) continue;
      elegidas.push(x);
    }
    return elegidas.map(tarjeta);
  }

  /* ========= 3. COMPARAR RESPUESTAS Y OPCIONES FALSAS ========= */

  // Formas equivalentes que se aceptan al escribir
  const CONTRACCIONES = {
    "i'm": "i am", "you're": "you are", "he's": "he is", "she's": "she is", "it's": "it is",
    "we're": "we are", "they're": "they are", "isn't": "is not", "aren't": "are not",
    "don't": "do not", "doesn't": "does not", "can't": "cannot", "what's": "what is",
    "that's": "that is", "there's": "there is", "i'll": "i will", "where's": "where is",
    "who's": "who is", "let's": "let us", "how's": "how is", "here's": "here is",
    "wasn't": "was not", "weren't": "were not", "didn't": "did not", "won't": "will not",
    "haven't": "have not", "hasn't": "has not", "shouldn't": "should not", "mustn't": "must not",
    "couldn't": "could not", "wouldn't": "would not",
    "you'll": "you will", "he'll": "he will", "she'll": "she will", "it'll": "it will",
    "we'll": "we will", "they'll": "they will",
    "i've": "i have", "you've": "you have", "we've": "we have", "they've": "they have",
    "i'd": "i would", "you'd": "you would", "he'd": "he would", "she'd": "she would",
    "we'd": "we would", "they'd": "they would"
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
    // «She's been» es «she has been», no «she is been»
    return t.replace(/\bcan not\b/g, "cannot").replace(/\b(he|she|it) is (never )?been\b/g, "$1 has $2been");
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
  // Con más de 40 repasos pendientes, la sesión de hoy solo trae repasos
  const LIMITE_NUEVO = 40;
  const sobrecarga = () => pendientes().length > LIMITE_NUEVO;
  // Examen semanal
  const PREGUNTAS_EXAMEN = 20, APROBADO_EXAMEN = 16;
  const RESPUESTAS_PARA_RACHA = 10;

  function progresoNuevo() {
    return {
      version: 1,
      tarjetas: {},   // id → { caja, proximo, subida, aciertos, fallos, desde }
      dias: {},       // id del día → { hechos: [bloques], completado, dialogo }
      racha: { actual: 0, mejor: 0, ultimoDia: null, protecciones: [] },
      actividad: {},  // fecha → respuestas ese día
      situaciones: {}, // id de la escena → { hecha, aciertos, total, mejor }
      repasoSituaciones: {}, // "escena:pregunta" fallada → fecha en que vuelve a salir
      examenes: {},   // número de semana → { fecha, aciertos, total, aprobado, mejor }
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
    p.situaciones = d.situaciones && typeof d.situaciones === "object" ? d.situaciones : {};
    p.repasoSituaciones = d.repasoSituaciones && typeof d.repasoSituaciones === "object" ? d.repasoSituaciones : {};
    p.examenes = d.examenes && typeof d.examenes === "object" ? d.examenes : {};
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

  // Apunta un acierto o un fallo y mueve la tarjeta de caja.
  // Si se usó la pista y se acierta, la tarjeta no sube de caja ese día.
  function responder(id, acierto, conPista) {
    introducir(id);
    const t = P.tarjetas[id];
    const d = hoy();
    const cajaAntes = t.caja;
    if (acierto && conPista) {
      t.aciertos++;
      t.subida = d; // hoy ya no sube
      if (t.proximo <= d) t.proximo = sumarDias(d, 1); // si tocaba repasarla, vuelve mañana
    } else if (acierto) {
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
    contarRespuesta(d);
    guardar();
    return { subio: t.caja > cajaAntes, caja: t.caja, proximo: t.proximo };
  }

  // Cada respuesta (también en Situaciones) cuenta para la racha del día
  function contarRespuesta(d) {
    P.actividad[d] = (P.actividad[d] || 0) + 1;
    if (P.actividad[d] === RESPUESTAS_PARA_RACHA) actualizarRacha(d);
  }

  function cuandoTexto(fecha) {
    const n = diasEntre(hoy(), fecha);
    return n <= 0 ? "hoy" : n === 1 ? "mañana" : "dentro de " + n + " días";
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
    if (bloquesHechos && dialogoHecho && !e.completado) {
      e.completado = hoy();
      return true;
    }
    return false;
  }
  function marcarBloque(dia, b) {
    const e = datosDia(dia);
    if (!e.hechos.includes(b)) e.hechos.push(b);
    revisarCompletado(dia);
    guardar();
  }
  function marcarDialogo(dia) {
    datosDia(dia).dialogo = hoy();
    const nuevo = revisarCompletado(dia);
    guardar();
    return nuevo;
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

  // Ajustes pequeños (voz, velocidad, «solo escuchar»): clave propia que empieza por ingles_
  const CLAVE_AJUSTES = "ingles_ajustes";
  function leerAjustes() {
    try { return JSON.parse(localStorage.getItem(CLAVE_AJUSTES)) || {}; } catch (e) { return {}; }
  }
  function guardarAjuste(clave, valor) {
    const a = leerAjustes();
    a[clave] = valor;
    try { localStorage.setItem(CLAVE_AJUSTES, JSON.stringify(a)); } catch (e) { /* nada */ }
  }

  // Velocidad del inglés: [normal, despacio]
  const VELOCIDADES = {
    normal: { nombre: "Normal", base: 0.95, despacio: 0.65 },
    poco: { nombre: "Un poco lenta", base: 0.82, despacio: 0.6 },
    lenta: { nombre: "Lenta", base: 0.7, despacio: 0.55 }
  };
  const velocidadElegida = () => VELOCIDADES[leerAjustes().velocidad] ? leerAjustes().velocidad : "normal";

  const Voz = {
    hay: "speechSynthesis" in window && "SpeechSynthesisUtterance" in window,
    voz: null,
    vozEs: null,
    inglesas: [],
    cargadas: false,
    sinIngles: false,
    ayudaMostrada: false
  };

  // Voces de broma o de efectos (Apple y otras): nunca se eligen ni se muestran
  const VOCES_BROMA = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical)\b/i;
  // Voces antiguas o robóticas: se muestran, pero no se eligen por defecto
  const VOCES_ROBOTICAS = /^(fred|junior|ralph|kathy|princess|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b|eloquence|espeak/i;
  const esBroma = (v) => VOCES_BROMA.test(v.name) || /speech\.synthesis\.voice\.(bahh|bells|boing|bubbles|cellos|deranged|hysterical|organ|trinoids|whisper|zarvox|albert|badnews|goodnews|jester|superstar|wobble)/i.test(v.voiceURI || "");

  // La calidad no siempre se puede saber: se adivina por el nombre de la voz
  function calidadVoz(v) {
    const texto = (v.name || "") + " " + (v.voiceURI || "");
    let puntos = 0;
    if (/premium/i.test(texto)) puntos += 50;
    if (/siri/i.test(texto)) puntos += 45;
    if (/enhanced|mejorada|neural|natural/i.test(texto)) puntos += 40;
    if (/^google/i.test(v.name || "")) puntos += 25;
    if (/compact/i.test(texto)) puntos -= 15;
    if (VOCES_ROBOTICAS.test(v.name || "") || VOCES_ROBOTICAS.test(v.voiceURI || "")) puntos -= 60;
    return puntos;
  }
  function puntosVoz(v) {
    let puntos = calidadVoz(v);
    if (/GB/i.test(v.lang)) puntos += 10;
    else if (/US/i.test(v.lang)) puntos += 6;
    if (v.localService) puntos += 3;
    if (v.default) puntos += 2;
    return puntos;
  }
  const acentoVoz = (v) => /GB/i.test(v.lang) ? "Británica" : /US/i.test(v.lang) ? "Americana" : "Otro acento";
  const nombreVoz = (v) => (v.name || "Voz").replace(/^(Microsoft|Google)\s+/i, "$1 ").trim();

  function elegirVoz() {
    if (!Voz.hay) return;
    const voces = speechSynthesis.getVoices();
    if (!voces.length) return;
    Voz.cargadas = true;
    const vistas = new Set();
    const ingles = voces.filter((v) => /^en[-_]/i.test(v.lang) && !esBroma(v))
      .filter((v) => { const k = v.voiceURI || v.name + v.lang; if (vistas.has(k)) return false; vistas.add(k); return true; });
    // Se muestran las británicas y americanas (si no hay, cualquier inglesa)
    const gbUs = ingles.filter((v) => /GB|US/i.test(v.lang));
    Voz.inglesas = (gbUs.length ? gbUs : ingles).slice().sort((a, b) => puntosVoz(b) - puntosVoz(a));
    Voz.mejor = Voz.inglesas[0] || null;
    const guardada = leerAjustes().voz;
    Voz.voz = (guardada && Voz.inglesas.find((v) => (v.voiceURI || v.name) === guardada)) || Voz.mejor;
    Voz.sinIngles = !Voz.voz;
    const primero = (lista) => lista.find((v) => v.localService) || lista[0];
    const espanol = voces.filter((v) => /^es[-_]/i.test(v.lang) && !esBroma(v));
    Voz.vozEs = primero(espanol.filter((v) => /^es[-_]ES/i.test(v.lang))) || primero(espanol) || null;
    pintarAvisos();
    const zona = document.getElementById("zona-voz");
    if (zona) pintarZonaVoz(zona);
  }
  if (Voz.hay) {
    elegirVoz();
    try { speechSynthesis.addEventListener("voiceschanged", elegirVoz); } catch (e) { speechSynthesis.onvoiceschanged = elegirVoz; }
  }
  // Se puede usar audio si hay voz del navegador (y no sabemos que falte el inglés)
  const audioUsable = () => Voz.hay && !Voz.sinIngles;

  function textoParaVoz(t) { return t.replace(/\.\.\./g, " ").replace(/\s+/g, " ").trim(); }

  // El significado en español, preparado para leerlo en voz alta
  function espanolParaVoz(t) {
    return t.replace(/\([^)]*\)/g, " ").replace(/\s[/·]\s/g, ", ").replace(/(\p{L})-(\p{L})/gu, "$1 $2")
      .replace(/\.\.\./g, " ").replace(/\s+/g, " ").trim();
  }
  const duracionEstimada = (texto, velocidad) => 700 + texto.length * 75 / velocidad;

  // Habla. Siempre se empieza desde un toque (el iPhone lo exige).
  // opciones: { idioma: "es", alTerminar: función, silencioso: true, voz: una voz concreta }
  function hablar(texto, despacio, opciones) {
    const o = opciones || {};
    const espanol = o.idioma === "es";
    const ritmo = VELOCIDADES[velocidadElegida()];
    const velocidad = espanol ? 1 : despacio ? ritmo.despacio : ritmo.base;
    const limpio = espanol ? espanolParaVoz(texto) : textoParaVoz(texto);
    let terminado = false;
    const terminar = () => {
      if (terminado) return;
      terminado = true;
      if (o.alTerminar) o.alTerminar();
    };
    if (!Voz.hay || (!espanol && Voz.sinIngles)) {
      if (!o.silencioso) mostrarAviso("Este móvil no tiene voz en inglés. La app funciona igual, sin audio.");
      if (o.alTerminar) setTimeout(terminar, duracionEstimada(limpio, velocidad));
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(limpio);
      const voz = espanol ? Voz.vozEs : (o.voz || Voz.voz);
      if (voz) { u.voice = voz; u.lang = voz.lang; } else { u.lang = espanol ? "es-ES" : "en-GB"; }
      u.rate = velocidad;
      let empezo = false;
      u.onstart = () => { empezo = true; };
      u.onend = terminar;
      u.onerror = terminar;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      // Por si el navegador no avisa al terminar
      if (o.alTerminar) setTimeout(terminar, duracionEstimada(limpio, velocidad) + 2500);
      setTimeout(() => {
        if (!empezo && !speechSynthesis.speaking && !Voz.ayudaMostrada) {
          Voz.ayudaMostrada = true;
          mostrarAviso("¿No se oye nada?", { texto: "Ayuda", hacer: abrirAyudaAudio });
        }
      }, 2500);
    } catch (error) {
      if (!o.silencioso) mostrarAviso("No se ha podido reproducir el audio.");
      if (o.alTerminar) setTimeout(terminar, 500);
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
    const conIlu = !o.sinDibujo && t && t.id && tieneIlustracion(t.id);
    const dibujo = o.sinDibujo || conIlu ? "" : dibujoDe(t);
    return h("div", { class: "ficha" + (o.grande ? " ficha-grande" : "") },
      h("div", { class: "ficha-textos" },
        conIlu ? ilustracion(t.id) : null,
        dibujo ? h("span", { class: "dibujo", "aria-hidden": "true", text: dibujo }) : null,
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
    poner(aviso, h("span", { text: texto }));
    if (accion) {
      anadir(aviso, h("button", {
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
    anadir(fondo, h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": titulo },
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
      anadir(caja, h("div", { class: "banda" },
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
      anadir(caja, h("div", { class: "banda" },
        h("p", { text: "Este navegador no tiene voz en inglés, así que no habrá audio. Todo lo demás funciona igual." })
      ));
    }
    if (!sePuedeGuardar) {
      anadir(caja, h("div", { class: "banda aviso-mal" },
        h("p", { text: "Este navegador no deja guardar datos (¿modo privado?). Tu progreso se perderá al cerrar." })
      ));
    }
  }

  // ----- Navegación por pestañas -----
  let vistaActual = "hoy";
  function irA(vista) {
    vistaActual = vista;
    for (const v of ["hoy", "curso", "situaciones", "buscar", "progreso"]) {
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
    if (vistaActual === "situaciones") pintarSituaciones();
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
    poner(capa, pintar());
    capa.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function cerrarPantalla() {
    pila.pop();
    mostrarPantalla();
  }
  function repintarPantalla(contenido) {
    const capa = $("#pantalla");
    poner(capa, contenido);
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
    const plan2 = planDeHoy();
    if (plan2.soloRepasos) plan = "Hoy solo repasos";
    else if (plan2.nuevo && plan2.nuevo.tipo === "dialogo" && cuantosRepasos) plan = nombreDia(plan2.nuevo.dia) + ": " + plan2.nuevo.dia.dialogo.titulo + " · diálogo al final";
    const examen = examenPendiente();

    poner(v, 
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
        plan2.soloRepasos
          ? h("p", { class: "nota destacada", text: "Tienes " + repasos.length + " repasos pendientes. Hoy solo repasas (hasta " + MAX_REPASOS + ") para que no se te acumulen. Cuando tengas " + LIMITE_NUEVO + " o menos, vuelve el contenido nuevo." })
          : repasos.length > MAX_REPASOS
            ? h("p", { class: "nota", text: "Hoy repasas " + MAX_REPASOS + ". Los demás se quedan para la próxima sesión." })
            : null,
        h("button", { class: "boton primario grande ancho", type: "button", onclick: empezarSesionDeHoy }, "Empezar sesión de hoy"),
        h("p", { class: "nota", text: "Unos 10-15 minutos. Puedes parar cuando quieras." })
      ),
      h("section", { class: "cifras" },
        cifra(String(racha.dias), racha.dias === 1 ? "día seguido" : "días seguidos", racha.protegida ? "Protegida" : null),
        cifra(String(repasos.length), "repasos pendientes"),
        cifra(diasCompletados() + "/" + TOTAL_DIAS, "días hechos")
      ),
      h("div", { class: "barra-avance", role: "progressbar", "aria-label": "Avance del curso", "aria-valuemin": "0", "aria-valuemax": String(TOTAL_DIAS), "aria-valuenow": String(diasCompletados()) },
        h("span", { style: "width:" + (diasCompletados() / TOTAL_DIAS * 100) + "%" })),
      examen !== null ? h("button", { class: "tarjeta atajo examen-hoy", type: "button", onclick: () => empezarExamen(examen) },
        h("span", { class: "atajo-etiqueta", text: "Examen" }),
        h("span", { class: "atajo-titulo", text: "📝 Examen de la semana " + examen }),
        h("span", { class: "atajo-texto", text: "20 preguntas de toda la semana, sin pistas. Se aprueba con 16." }),
        h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })
      ) : null,
      situacionesParaRepasar().length ? h("button", { class: "tarjeta atajo", type: "button", onclick: abrirRepasoSituaciones },
        h("span", { class: "atajo-etiqueta", text: "Repaso" }),
        h("span", { class: "atajo-titulo", text: "💬 " + situacionesParaRepasar().length + (situacionesParaRepasar().length === 1 ? " pregunta" : " preguntas") + " de situaciones" }),
        h("span", { class: "atajo-texto", text: "Las que fallaste. Vuelven hasta que las aciertes." }),
        h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })
      ) : null,
      h("div", { class: "accesos" },
        h("button", { class: "tarjeta acceso", type: "button", onclick: abrirFrases },
          h("span", { class: "acceso-emoji", "aria-hidden": "true", text: "🗂️" }),
          h("span", { class: "acceso-titulo", text: "Frases" }),
          h("span", { class: "acceso-texto", text: TEMAS.length + " temas: bar, médico, viajes…" })),
        h("button", { class: "tarjeta acceso", type: "button", onclick: abrirGramatica },
          h("span", { class: "acceso-emoji", "aria-hidden": "true", text: "📐" }),
          h("span", { class: "acceso-titulo", text: "Gramática" }),
          h("span", { class: "acceso-texto", text: "Todas las reglas juntas" })),
        h("button", { class: "tarjeta acceso", type: "button", onclick: () => irA("situaciones") },
          h("span", { class: "acceso-emoji", "aria-hidden": "true", text: "💬" }),
          h("span", { class: "acceso-titulo", text: "Situaciones" }),
          h("span", { class: "acceso-texto", text: situacionesHechas() + " de " + SITUACIONES.length + " escenas" })),
        h("button", { class: "tarjeta acceso", type: "button", onclick: () => abrirModoEscuchar() },
          h("span", { class: "acceso-emoji", "aria-hidden": "true", text: "🎧" }),
          h("span", { class: "acceso-titulo", text: "Modo escuchar" }),
          h("span", { class: "acceso-texto", text: "Escucha y repite" })),
        h("button", { class: "tarjeta acceso", type: "button", onclick: () => abrirSonidos() },
          h("span", { class: "acceso-emoji", "aria-hidden": "true", text: "👄" }),
          h("span", { class: "acceso-titulo", text: "Sonidos difíciles" }),
          h("span", { class: "acceso-texto", text: SONIDOS.length + " sonidos para hispanohablantes" })),
        h("button", { class: "tarjeta acceso", type: "button", onclick: () => abrirCualHasOido() },
          h("span", { class: "acceso-emoji", "aria-hidden": "true", text: "👂" }),
          h("span", { class: "acceso-titulo", text: "¿Cuál has oído?" }),
          h("span", { class: "acceso-texto", text: "Distingue palabras parecidas" }))
      ),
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
    poner(v, 
      h("header", { class: "cabecera" },
        h("h1", { text: "Curso" }),
        h("p", { class: "subtitulo", text: TOTAL_DIAS + " días de A2 a B1. Todos abiertos: empieza por donde quieras." })
      ),
      h("button", { class: "tarjeta atajo", type: "button", onclick: () => abrirSonidos() },
        h("span", { class: "atajo-etiqueta", text: "Pronunciación" }),
        h("span", { class: "atajo-titulo", text: "👄 Sonidos difíciles" }),
        h("span", { class: "atajo-texto", text: "th, h, v y b, i larga, -s, -ed y la s del principio" }),
        h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })
      ),
      h("button", { class: "tarjeta atajo", type: "button", onclick: abrirFrases },
        h("span", { class: "atajo-etiqueta", text: "Por temas" }),
        h("span", { class: "atajo-titulo", text: "🗂️ Frases para cada momento" }),
        h("span", { class: "atajo-texto", text: TEMAS.length + " temas, con los verbos irregulares y las palabras que engañan" }),
        h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })
      ),
      h("p", { class: "leyenda" },
        h("span", { class: "etiqueta-estado sin-empezar", text: "Sin empezar" }),
        h("span", { class: "etiqueta-estado en-curso", text: "En marcha" }),
        h("span", { class: "etiqueta-estado hecho", text: "Visto" }),
        h("span", { class: "etiqueta-estado dominado", text: "Dominado" })),
      h("p", { class: "nota", text: "Dominado: todas las tarjetas del día están en la caja 3 o más." }),
      ...CURSO.semanas.map((s) => h("section", { class: "semana", id: "semana-" + s.numero },
        h("h2", { class: "semana-titulo" },
          h("span", { class: "semana-num", text: "Semana " + s.numero }),
          h("span", { text: s.titulo })
        ),
        h("ul", { class: "lista-dias" }, s.dias.map(filaDia), filaExamen(s.numero))
      ))
    );
  }

  function irASemana(n) {
    const s = document.getElementById("semana-" + n);
    if (s) s.scrollIntoView({ behavior: "auto", block: "start" });
  }

  // Sin empezar · En marcha · Visto · Dominado (todas sus tarjetas en la caja 3 o más)
  function diaDominado(dia) {
    if (!diaHecho(dia)) return false;
    // Un día solo de diálogo no tiene tarjetas: cuenta como dominado al aprobar el examen de su semana
    if (!dia.elementos.length) return Boolean(P.examenes[dia.semana] && P.examenes[dia.semana].aprobado);
    return dia.elementos.every((id) => P.tarjetas[id] && P.tarjetas[id].caja >= 3);
  }
  function textoEstadoDia(dia) {
    const e = estadoDia(dia);
    if (e.completado) return diaDominado(dia) ? { texto: "Dominado", clase: "dominado" } : { texto: "Visto", clase: "hecho" };
    if (e.hechos > 0 || e.dialogo) return { texto: "En marcha" + (e.total > 1 ? " · parte " + e.hechos + " de " + e.total : ""), clase: "en-curso" };
    return { texto: "Sin empezar", clase: "sin-empezar" };
  }

  function filaDia(dia) {
    const estadoTexto = textoEstadoDia(dia);
    const cuantos = dia.elementos.length
      ? dia.elementos.length + " elementos"
      : dia.dialogo ? "Diálogo · " + dia.dialogo.lineas.length + " frases" : "";
    return h("li", {},
      h("button", { class: "fila-dia " + estadoTexto.clase, type: "button", onclick: () => abrirDia(dia) },
        h("span", { class: "dia-num" + (dia.tema && !["hecho", "dominado"].includes(estadoTexto.clase) ? " emoji" : ""), "aria-hidden": "true" },
          estadoTexto.clase === "dominado" ? h("span", { text: "★" })
            : estadoTexto.clase === "hecho" ? h("span", { class: "icono", svg: ICONOS.bien }) : (dia.emoji || dia.numero || "+")),
        h("span", { class: "dia-textos" },
          h("span", { class: "dia-nombre", text: dia.tema ? dia.titulo : nombreDia(dia) + " · " + dia.titulo }),
          h("span", { class: "dia-detalle" }, cuantos + " · ", h("span", { class: "etiqueta-estado " + estadoTexto.clase, text: estadoTexto.texto }))
        ),
        h("span", { class: "flecha", "aria-hidden": "true", text: "›" })
      )
    );
  }

  function filaExamen(n) {
    const r = P.examenes[n];
    const terminada = semanaTerminada(n);
    const detalle = r
      ? (r.aprobado ? "Aprobado · mejor nota " + r.mejor + " de " + r.total : "Último intento: " + r.aciertos + " de " + r.total + " · repítelo cuando quieras")
      : terminada ? "Pendiente · 20 preguntas de toda la semana" : "Mejor al terminar la semana · 20 preguntas";
    return h("li", {},
      h("button", { class: "fila-dia fila-examen" + (r && r.aprobado ? " hecho" : ""), type: "button", onclick: () => empezarExamen(n) },
        h("span", { class: "dia-num emoji", "aria-hidden": "true" }, r && r.aprobado ? h("span", { class: "icono", svg: ICONOS.bien }) : "📝"),
        h("span", { class: "dia-textos" },
          h("span", { class: "dia-nombre", text: "Examen de la semana " + n }),
          h("span", { class: "dia-detalle", text: detalle })),
        h("span", { class: "flecha", "aria-hidden": "true", text: "›" })));
  }

  // ---------- FRASES POR TEMAS ----------
  function abrirFrases() { abrirPantalla(pintarFrases); }
  function pintarFrases() {
    return h("div", { class: "pagina" },
      cabecera("Frases", cerrarPantalla, "Volver"),
      h("h2", { class: "titulo-dia", text: "Frases para cada momento" }),
      h("p", { class: "nota", text: "Entra en un tema para verlo entero, escucharlo o practicarlo. Lo que practiques también entra en tus repasos." }),
      h("ul", { class: "lista-dias" }, TEMAS.map(filaDia))
    );
  }

  // ---------- GRAMÁTICA: las reglas de todos los días, juntas ----------
  function abrirGramatica() { abrirPantalla(pintarGramatica); }
  function pintarGramatica() {
    return h("div", { class: "pagina" },
      cabecera("Gramática", cerrarPantalla, "Volver"),
      h("h2", { class: "titulo-dia", text: "Todas las reglas del curso" }),
      h("p", { class: "nota", text: "Para consultar una duda rápida. Toca una regla para ver sus ejemplos." }),
      ...CURSO.semanas.map((s) => h("section", { class: "semana" },
        h("h3", { class: "semana-titulo" }, h("span", { class: "semana-num", text: "Semana " + s.numero }), h("span", { text: s.titulo })),
        h("ul", { class: "lista-dias" }, s.dias.filter((d) => d.elementos.length).map((d) => h("li", {},
          h("button", { class: "fila-dia", type: "button", onclick: () => abrirDia(d) },
            h("span", { class: "dia-num", "aria-hidden": "true", text: d.numero || "+" }),
            h("span", { class: "dia-textos" },
              h("span", { class: "dia-nombre", text: d.titulo }),
              h("span", { class: "dia-detalle", text: d.regla })),
            h("span", { class: "flecha", "aria-hidden": "true", text: "›" })))))
      ))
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
        acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => empezarRepasoDia(dia) }, dia.tema ? "Practicar este tema otra vez" : "Practicar este día otra vez"));
      }
    }
    acciones.push(h("button", { class: "boton secundario ancho", type: "button", onclick: () => abrirModoEscuchar({ tipo: "dia", dia }) },
      h("span", { "aria-hidden": "true", text: "🎧" }), dia.tema ? "Escuchar este tema" : "Escuchar este día"));
    if (dia.dialogo) {
      acciones.unshift(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => abrirDialogo(dia) }, "Practicar el diálogo"));
      acciones.push(h("button", { class: "boton secundario ancho", type: "button", onclick: () => empezarRepasoSemana(dia.semana) }, "Repasar las frases de la semana " + dia.semana));
    }

    return h("div", { class: "pagina" },
      cabecera(nombreDia(dia), cerrarPantalla, "Volver"),
      h("h2", { class: "titulo-dia", text: dia.titulo }),
      e.completado ? h("p", { class: "estado-dia hecho" }, h("span", { class: "icono", svg: ICONOS.bien }),
        diaDominado(dia) ? "Dominado: todo en la caja 3 o más" : "Visto") : null,
      h("section", { class: "regla" },
        h("p", { class: "sobretitulo", text: dia.tema ? "Consejo" : "La regla del día" }),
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
        h("h3", { class: "seccion-titulo", text: dia.tema ? "Todo lo de este tema" : "Todo lo de este día" }),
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
    ...[...TARJETAS.values()].map((t) => ({ t, donde: t.dias.map((d) => nombreDia(DIA[d]) + (DIA[d].tema ? " · " + DIA[d].titulo : "")).join(", ") })),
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
      anadir(v, 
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
      cuenta.textContent = "Busca entre " + TARJETAS.size + " palabras y frases, por ejemplo «frío», «hotel» o «how much».";
      lista.replaceChildren();
      return;
    }
    cuenta.textContent = encontrados.length
      ? encontrados.length + (encontrados.length === 1 ? " resultado" : " resultados") + (encontrados.length > 60 ? " (se ven los 60 primeros)" : "")
      : "No hay nada con «" + textoBusqueda.trim() + "». Prueba con otra palabra.";
    poner(lista, ...encontrados.slice(0, 60).map((r) =>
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

    poner(v, 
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
        cifra(diasCompletados() + "/" + TOTAL_DIAS, "días hechos", diaHecho(DIA.extra) ? "+ Extra" : null),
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
          : h("p", { class: "nota tarjeta", text: "Aquí verás las que más te cuesten. De momento, ninguna." }),
        dificiles.length ? h("button", { class: "boton secundario ancho espacio-arriba", type: "button", onclick: () => abrirModoEscuchar({ tipo: "dificiles" }) },
          h("span", { "aria-hidden": "true", text: "🎧" }), "Escuchar mis difíciles") : null
      ),
      h("section", { class: "tarjeta", id: "zona-voz", "aria-label": "Voz en inglés" }),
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
    pintarZonaVoz($("#zona-voz"));
  }

  // ----- Voz en inglés y velocidad (en Progreso) -----
  const FRASE_PRUEBA = { en: "Hello! I'm from Spain. Nice to meet you.", pron: "jelóu! áim from spéin. náis tu miit yu", es: "¡Hola! Soy de España. Encantado de conocerte." };

  function pintarZonaVoz(zona) {
    const elegida = velocidadElegida();
    const guardada = leerAjustes().voz || "";
    const clave = (v) => v.voiceURI || v.name;
    const filaVoz = (v, auto) => {
      const marcada = auto ? !guardada || !Voz.inglesas.some((x) => clave(x) === guardada) : clave(v) === guardada;
      const alta = v && calidadVoz(v) >= 35;
      return h("li", { class: "fila-voz" + (marcada ? " marcada" : "") },
        h("label", { class: "voz-elegir" },
          h("input", {
            type: "radio", name: "voz-ingles", value: auto ? "" : clave(v), checked: marcada,
            onchange: () => {
              guardarAjuste("voz", auto ? "" : clave(v));
              elegirVoz();
              hablar(FRASE_PRUEBA.en, false);
            }
          }),
          h("span", { class: "voz-textos" },
            h("span", { class: "voz-nombre", text: auto ? "Automática" : nombreVoz(v) }),
            h("span", { class: "voz-detalle", text: auto
              ? (v ? "La mejor que hay: " + nombreVoz(v) : "Elige sola la mejor")
              : acentoVoz(v) + (alta ? " · alta calidad" : "") + (v.localService === false ? " · necesita internet" : "") }))
        ),
        v ? h("button", {
          class: "boton pequeno", type: "button", "aria-label": "Probar " + (auto ? "voz automática" : nombreVoz(v)),
          onclick: () => hablar(FRASE_PRUEBA.en, false, { voz: v })
        }, h("span", { class: "icono", svg: ICONOS.altavoz }), "Probar") : null
      );
    };
    const grupos = [["Británicas", (v) => /GB/i.test(v.lang)], ["Americanas", (v) => /US/i.test(v.lang)], ["Otros acentos", (v) => !/GB|US/i.test(v.lang)]]
      .map(([nombre, filtro]) => [nombre, Voz.inglesas.filter(filtro)]).filter(([, lista]) => lista.length);

    poner(zona, 
      h("h2", { class: "seccion-titulo", text: "Voz en inglés" }),
      h("div", { class: "frase-prueba" },
        h("p", { class: "en", lang: "en", text: FRASE_PRUEBA.en }),
        h("p", { class: "pron" }, h("span", { class: "etiqueta-pron", text: "Se dice " }), FRASE_PRUEBA.pron),
        h("p", { class: "es", text: FRASE_PRUEBA.es })),
      h("h3", { class: "sub-titulo", text: "Velocidad" }),
      h("div", { class: "segmentos", role: "group", "aria-label": "Velocidad del inglés" },
        Object.entries(VELOCIDADES).map(([id, vel]) => h("button", {
          class: "segmento" + (id === elegida ? " activo" : ""), type: "button", "aria-pressed": id === elegida ? "true" : "false",
          onclick: () => { guardarAjuste("velocidad", id); pintarZonaVoz(zona); hablar(FRASE_PRUEBA.en, false); }
        }, vel.nombre))),
      h("p", { class: "nota", text: "El botón «Despacio» de cada frase va siempre un poco más lento que esto." }),
      h("h3", { class: "sub-titulo", text: "Voz" }),
      !Voz.hay
        ? h("p", { class: "nota", text: "Este navegador no tiene voces. La app funciona igual, sin audio." })
        : !Voz.cargadas
          ? h("p", { class: "nota", text: "Cargando las voces del móvil… Si no aparecen, toca «Probar» o vuelve a entrar." },
            h("button", { class: "boton pequeno espacio-arriba", type: "button", onclick: () => { hablar(FRASE_PRUEBA.en, false); setTimeout(elegirVoz, 600); } },
              h("span", { class: "icono", svg: ICONOS.altavoz }), "Probar"))
          : !Voz.inglesas.length
            ? h("p", { class: "nota", text: "Este móvil no tiene voces en inglés. En el iPhone: Ajustes > Accesibilidad > Contenido leído > Voces > Inglés." })
            : h("div", {},
              h("ul", { class: "lista-voces" }, filaVoz(Voz.mejor, true)),
              ...grupos.map(([nombre, lista]) => h("div", {},
                h("p", { class: "sobretitulo grupo-voces", text: nombre + " (" + lista.length + ")" }),
                h("ul", { class: "lista-voces" }, lista.map((v) => filaVoz(v, false)))))
            ),
      Voz.hay ? h("p", { class: "nota", text: "Las voces «mejorada» o «premium» suenan mucho más naturales. En el iPhone se descargan gratis en Ajustes > Accesibilidad > Contenido leído > Voces > Inglés." }) : null
    );
  }

  function copiarProgreso() {
    const texto = exportar();
    const zona = $("#zona-copia");
    const area = h("textarea", { class: "campo area", rows: "3", readonly: true, "aria-label": "Texto de tu copia de seguridad" });
    area.value = texto;
    poner(zona, area);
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
    const reconocer = (audioUsable() ? ["significado", "escuchar"] : ["significado"]).concat(tieneIlustracion(id) ? ["dibujo"] : []);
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
    mezclar(ids).forEach((id, n) => pasos.push({ t: "ejercicio", id, modo: tieneIlustracion(id) ? "dibujo" : reconocer[n % reconocer.length] }));
    mezclar(ids).forEach((id, n) => {
      const puedeOrdenar = palabras(tarjeta(id).en).length >= 3;
      pasos.push({ t: "ejercicio", id, modo: puedeOrdenar && n % 2 === 0 ? "ordenar" : "escribir" });
    });
    pasos.push({ t: "fin-bloque", dia, b });
    return pasos;
  }

  // Qué trae la sesión de hoy: repasos y, si no hay demasiados, lo nuevo del día que toca
  function planDeHoy() {
    const todos = pendientes();
    const soloRepasos = todos.length > LIMITE_NUEVO;
    const dia = soloRepasos ? null : siguienteDia();
    let nuevo = null;
    if (dia) {
      const b = siguienteBloque(dia);
      if (b !== null) nuevo = { tipo: "bloque", dia, b };
      // Día solo de diálogo (7, 14, 21, 28…), o día con las partes hechas y el diálogo sin hacer
      else if (dia.dialogo && !estadoDia(dia).dialogo) nuevo = { tipo: "dialogo", dia };
    }
    return { repasos: todos.slice(0, MAX_REPASOS), pendientes: todos.length, soloRepasos, nuevo };
  }

  function empezarSesionDeHoy() {
    const plan = planDeHoy();
    const pasos = plan.repasos.map((id) => ({ t: "ejercicio", id, modo: modoRepaso(id), repaso: true }));
    if (plan.nuevo) {
      P.diaActual = plan.nuevo.dia.id;
      guardar();
      if (plan.nuevo.tipo === "bloque") pasos.push(...pasosDeBloque(plan.nuevo.dia, plan.nuevo.b));
      else pasos.push({ t: "dialogo", dia: plan.nuevo.dia }); // el diálogo, siempre como último paso
    }
    if (!pasos.length) {
      mostrarAviso("Hoy no tienes nada pendiente. Puedes repasar cualquier día desde Curso.");
      return;
    }
    if (pasos.length === 1 && pasos[0].t === "dialogo") {
      abrirDialogo(pasos[0].dia);
      return;
    }
    empezarSesion(pasos, "Sesión de hoy");
    S.soloRepasos = plan.soloRepasos;
    S.pendientesAlEmpezar = plan.pendientes;
  }

  // ---------- Examen de la semana ----------
  const diasDeSemana = (n) => diasDeContenido.filter((d) => d.semana === n);
  const semanaTerminada = (n) => diasDeSemana(n).length > 0 && diasDeSemana(n).every(diaHecho);
  // La primera semana terminada que aún no tiene examen
  function examenPendiente() {
    const n = CURSO.semanas.map((s) => s.numero).find((x) => semanaTerminada(x) && !P.examenes[x]);
    return n === undefined ? null : n;
  }
  function modoExamen(id) {
    const t = tarjeta(id);
    const modos = ["significado", "escribir"];
    if (audioUsable()) modos.push("escuchar");
    if (tieneIlustracion(id)) modos.push("dibujo");
    if (palabras(t.en).length >= 3) modos.push("ordenar");
    return alAzar(modos);
  }
  function empezarExamen(n) {
    const ids = mezclar([...new Set(diasDeSemana(n).flatMap((d) => d.elementos))]).slice(0, PREGUNTAS_EXAMEN);
    if (!ids.length) return;
    const pasos = ids.map((id) => { introducir(id); return { t: "ejercicio", id, modo: modoExamen(id), examen: true }; });
    empezarSesion(pasos, "Examen · semana " + n);
    S.examen = n;
    S.fallos = [];
  }

  function empezarLeccion(dia, b) {
    // Un tema de frases no cambia el día del curso por el que vas
    if (!dia.tema) {
      P.diaActual = dia.id;
      guardar();
    }
    empezarSesion(pasosDeBloque(dia, b), nombreDia(dia));
    if (dia.tema) S.tema = dia;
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
    else if (paso.t === "dialogo") cuerpo = pintarPasoDialogo(paso);
    else cuerpo = pintarEjercicio(paso);
    return h("div", { class: "pagina sesion" }, arriba, cuerpo);
  }

  function pintarPasoDialogo(paso) {
    const dia = paso.dia;
    return h("div", { class: "contenido-sesion entrar", "data-paso": "dialogo" },
      h("p", { class: "sobretitulo", text: "Último paso · " + nombreDia(dia) }),
      h("h2", { class: "titulo-grande", text: dia.dialogo.titulo }),
      h("p", { class: "nota", text: dia.elementos.length
        ? "Para terminar el día, practica el diálogo por papeles."
        : "Hoy toca el diálogo de repaso de la semana. Lo practicas por papeles: la app dice un papel y tú, el otro." }),
      h("div", { class: "pie-sesion" },
        h("button", { class: "boton primario grande ancho", type: "button", onclick: () => abrirDialogo(dia, true) }, "Empezar el diálogo"),
        h("button", { class: "boton texto ancho", type: "button", onclick: siguientePaso }, "Dejarlo para mañana"))
    );
  }

  function pintarRegla(paso) {
    const total = paso.dia.bloques.length;
    return h("div", { class: "contenido-sesion entrar" },
      h("p", { class: "sobretitulo", text: nombreDia(paso.dia) + (total > 1 ? " · parte " + (paso.b + 1) + " de " + total : "") }),
      h("h2", { class: "titulo-grande", text: paso.dia.titulo }),
      h("section", { class: "regla" },
        h("p", { class: "sobretitulo", text: paso.dia.tema ? "Consejo" : "La regla" }),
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
    if (modo === "dibujo" && !tieneIlustracion(t.id)) modo = "significado";
    const ex = { modo, t };
    if (modo === "significado" || modo === "escuchar") {
      ex.opciones = mezclar([t, ...opcionesFalsas(t.id, modo === "significado" ? "es" : "en")]);
    }
    if (modo === "dibujo") {
      const falsas = opcionesDibujo(t.id);
      if (falsas.length === 3) ex.opciones = mezclar([t, ...falsas]);
      else { ex.modo = "significado"; ex.opciones = mezclar([t, ...opcionesFalsas(t.id, "es")]); }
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
      escribir: "Escríbelo en inglés",
      dibujo: "¿Qué es?"
    }[ex.modo];
    anadir(caja, h("p", { class: "sobretitulo", text: (paso.repaso ? "Repaso · " : paso.otraVez ? "Otra vez · " : "") + titulo }));

    if (ex.modo === "significado") {
      anadir(caja, 
        h("div", { class: "pregunta" },
          h("p", { class: "en grande", lang: "en", text: t.en }),
          h("p", { class: "pron" }, h("span", { class: "etiqueta-pron", text: "Se dice " }), t.pron),
          botonesAudio(t.en)
        ),
        filaPista(paso, () => "Empieza por «" + t.es.replace(/^[¿¡(«"]+/, "").charAt(0).toUpperCase() + "…»"),
        h("div", { class: "opciones" }, ex.opciones.map((o) =>
          h("button", { class: "opcion", type: "button", "data-id": o.id, onclick: (ev) => corregir(paso, o.id === t.id, ev.currentTarget, respuesta) },
            h("span", { class: "opcion-texto", text: o.es })))),
        respuesta
      );
    } else if (ex.modo === "dibujo") {
      anadir(caja, 
        h("div", { class: "pregunta" }, ilustracion(t.id, "que-es-ilu")),
        filaPista(paso, () => "Empieza por «" + palabras(t.en)[0] + "…»"),
        h("div", { class: "opciones" }, ex.opciones.map((o) =>
          h("button", { class: "opcion", type: "button", "data-id": o.id, lang: "en", onclick: (ev) => { paso.elegida = o.en; corregir(paso, o.id === t.id, ev.currentTarget, respuesta); } },
            h("span", { class: "opcion-texto", text: o.en }),
            h("span", { class: "opcion-detalle", text: o.pron + " · " + o.es })))),
        respuesta
      );
    } else if (ex.modo === "escuchar") {
      hablar(t.en, false);
      anadir(caja, 
        h("div", { class: "pregunta" },
          h("button", { class: "boton-escuchar-grande", type: "button", "aria-label": "Escuchar otra vez", onclick: () => hablar(t.en, false) },
            h("span", { class: "icono", svg: ICONOS.altavoz })),
          h("button", { class: "boton pequeno texto", type: "button", onclick: () => hablar(t.en, true) }, "Escuchar despacio")
        ),
        filaPista(paso, () => "Empieza por «" + palabras(t.en)[0] + "…»"),
        h("div", { class: "opciones" }, ex.opciones.map((o) =>
          h("button", { class: "opcion", type: "button", "data-id": o.id, lang: "en", onclick: (ev) => { paso.elegida = o.en; corregir(paso, o.id === t.id, ev.currentTarget, respuesta); } },
            h("span", { class: "opcion-texto", text: o.en }),
            h("span", { class: "opcion-detalle", text: o.pron + " · " + o.es })))),
        respuesta
      );
    } else if (ex.modo === "ordenar") {
      const frase = h("div", { class: "frase-ordenar", "aria-label": "Tu frase", "aria-live": "polite" });
      const banco = h("div", { class: "banco" });
      const comprobar = h("button", { class: "boton primario grande ancho", type: "button", disabled: true }, "Comprobar");
      const pintarFichas = () => {
        poner(frase, ...(ex.elegidas.length ? ex.elegidas.map((f) =>
          h("button", { class: "ficha-palabra elegida", type: "button", lang: "en", onclick: () => {
            ex.elegidas = ex.elegidas.filter((x) => x !== f);
            pintarFichas();
          } }, f.p)) : [h("span", { class: "frase-vacia", text: "Toca las palabras en orden" })]));
        poner(banco, ...ex.banco.map((f) => {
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
      const primera = ex.banco.find((f) => f.i === 0);
      anadir(caja, 
        h("div", { class: "pregunta" }, h("p", { class: "es grande", text: t.es })),
        filaPista(paso, () => "La primera palabra es «" + primera.p + "»", () => {
          ex.elegidas = [primera].concat(ex.elegidas.filter((f) => f !== primera));
          pintarFichas();
        }),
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
      anadir(botones, 
        h("button", { class: "boton primario grande ancho", type: "button", onclick: () => enviar(false) }, "Comprobar"),
        h("button", { class: "boton texto ancho", type: "button", onclick: () => enviar(true) }, "No lo sé")
      );
      anadir(caja, 
        h("div", { class: "pregunta" }, h("p", { class: "es grande", text: t.es })),
        filaPista(paso, () => "Pista: " + patronPista(t.en)),
        campo, botones, respuesta
      );
    }
    return caja;
  }

  // ----- Pistas -----
  function filaPista(paso, textoPista, accion) {
    if (paso.examen) return null;
    const salida = h("p", { class: "pista-texto", "aria-live": "polite" });
    const boton = h("button", {
      class: "boton pequeno pista", type: "button",
      onclick: () => {
        paso.pista = true;
        boton.disabled = true;
        salida.textContent = textoPista();
        if (accion) accion();
      }
    }, h("span", { "aria-hidden": "true", text: "💡" }), "Pista");
    if (paso.pista) {
      boton.disabled = true;
      salida.textContent = textoPista();
    }
    return h("div", { class: "fila-pista" }, boton, salida);
  }

  // "I am happy" → "I __ _____"; una palabra sola → primera letra y huecos
  function patronPista(en) {
    const ps = palabras(textoParaVoz(en).replace(/[?!.,]+$/, ""));
    if (ps.length === 1) return ps[0].charAt(0) + " " + "_ ".repeat(Math.max(0, ps[0].length - 1)).trim();
    return [ps[0]].concat(ps.slice(1).map((p) => p.replace(/[A-Za-z0-9']/g, "_"))).join(" ");
  }

  // ----- Por qué está mal: una frase sencilla, solo si hay una regla clara -----
  const ADJETIVOS = ["tall", "short", "young", "old", "friendly", "nice", "funny", "quiet", "busy", "big", "small",
    "new", "clean", "dirty", "beautiful", "tired", "hungry", "good", "red", "white", "free", "black", "cured", "sparkling"];
  const FRECUENCIA = ["always", "usually", "often", "sometimes", "never"];
  const DIAS_SEMANA = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const tokens = (t) => t.toLowerCase().replace(/[’‘`´]/g, "'").replace(/[.,!?¿¡;"]/g, " ").split(/\s+/).filter(Boolean);
  const mismoGrupo = (a, b) => a.length === b.length && a.slice().sort().join(" ") === b.slice().sort().join(" ");

  // Pasado de los verbos irregulares → su forma normal (sale del tema «verbos»)
  const BASE_IRREGULAR = Object.fromEntries((DIA["tema-verbos"] ? DIA["tema-verbos"].elementos : [])
    .map((id) => id.split(", "))
    .filter(([base, pasado]) => base !== "be" && base !== pasado)
    .map(([base, pasado]) => [pasado, base]));
  const SUJETO_A_OBJETO = { i: "me", he: "him", she: "her", we: "us", they: "them" };

  function explicarError(objetivo, escrito) {
    if (!escrito || !escrito.trim()) return null;
    const T = tokens(objetivo), W = tokens(escrito);
    const TN = normalizarIngles(objetivo).split(" "), WN = normalizarIngles(escrito).split(" ");
    const tn = " " + TN.join(" ") + " ", wn = " " + WN.join(" ") + " ";
    const w = " " + W.join(" ") + " ";
    const pregunta = /\?\s*$/.test(objetivo);

    if (TN[0] === "it" && TN[1] === "is" && WN[0] === "is" && !pregunta)
      return "En inglés no se quita el sujeto: se dice «It's…», nunca «Is…» solo.";
    if ((T.includes("it's") && W.includes("its") && !T.includes("its")) || (T.includes("its") && W.includes("it's") && !T.includes("it's")))
      return "«its» (sin apóstrofo) es «su», de una cosa; «it's» es «it is».";
    // Semana 5: falta am / is / are delante de -ing
    const conIng = tn.match(/ (?:am|is|are) (?:not )?(?:\w+ )?(\w+ing) /);
    if (conIng && wn.includes(" " + conIng[1] + " ") && !/ (am|is|are|was|were|be) /.test(wn))
      return "Antes de un verbo en -ing hace falta am, is o are: I'm working, nunca «I working».";
    // Semana 5: I / he / she donde va me / him / her
    if (TN.length === WN.length && TN.some((x, i) => i > 0 && SUJETO_A_OBJETO[WN[i]] === x))
      return "Detrás del verbo o de una preposición se usa me, him, her, us o them: She helps me.";
    // Semana 6: much y many, more con adjetivo corto, «to» de más
    if (/ many /.test(tn) && / much /.test(wn) && !/ much /.test(tn)) return "Con lo que se puede contar se usa «many»: many people.";
    if (/ much /.test(tn) && / many /.test(wn) && !/ many /.test(tn)) return "Con lo que no se cuenta se usa «much»: much time.";
    if (/ more (big|small|cheap|old|young|fast|easy|good|bad)(er)? /.test(wn) && !/ more /.test(tn))
      return "Los adjetivos cortos no llevan «more»: cambian ellos. Bigger, cheaper, easier. Y good → better, bad → worse.";
    const conTo = wn.match(/ (should|must|could|will|would|might|may) (?:not )?to /);
    if (conTo && !tn.includes(conTo[0])) return "Después de «" + conTo[1] + "», el verbo va sin «to».";
    // Semana 7: el pasado
    for (const [i, a] of TN.entries()) {
      const b = WN[i];
      if (!b || a === b) continue;
      if (TN.slice(0, i).includes("did") && (BASE_IRREGULAR[b] === a || b === a + "ed" || b === a + "d"))
        return "Después de «did» o «didn't», el verbo vuelve a su forma normal: I didn't go.";
      if (BASE_IRREGULAR[a] && (b === BASE_IRREGULAR[a] || b === BASE_IRREGULAR[a] + "ed" || b === BASE_IRREGULAR[a] + "d"))
        return "Es un verbo irregular: el pasado de «" + BASE_IRREGULAR[a] + "» es «" + a + "».";
      break;
    }
    if (/ can to | cannot to /.test(wn)) return "Después de can, el verbo va sin «to»: I can swim.";
    if (tn.includes(" there is ") && wn.includes(" there are ") && !tn.includes(" there are "))
      return "«There is» es para una cosa; «there are», para varias.";
    if (tn.includes(" there are ") && wn.includes(" there is ") && !tn.includes(" there is "))
      return "«There are» es para varias cosas; «there is», para una.";
    if (/ (have|has) /.test(wn) && / years? /.test(wn) && / (i|you|he|she|we|they) (am|are|is) /.test(tn))
      return "La edad se dice con «to be», no con «tener»: I am twenty-five.";
    if (/ a (apple|hour|orange|egg|idea) /.test(w)) return "Antes de sonido de vocal se dice «an»: an apple, an hour.";
    if (/ (mans|womans|childs|childrens|foots|tooths|peoples|mens|womens|persons) /.test(w))
      return "Es un plural irregular: man → men, woman → women, child → children, foot → feet, tooth → teeth, person → people.";
    if (/ hundreds /.test(wn) && / hundred /.test(tn)) return "«Hundred» no lleva -s detrás de un número: six hundred.";
    if (/ fourty /.test(wn)) return "«Forty» (40) se escribe sin «u».";
    if (/ dessert /.test(tn) && / desert /.test(wn)) return "«Dessert» (dos s) es postre; «desert» es desierto.";
    if (/ desert /.test(tn) && / dessert /.test(wn)) return "«Desert» (una s) es desierto; «dessert» es postre.";
    if (tn.includes(" does not ") && wn.includes(" do not ") && !tn.includes(" do not "))
      return "Con he, she e it se dice «doesn't», no «don't».";
    if (tn.includes(" do not ") && wn.includes(" does not ") && !tn.includes(" does not "))
      return "Con I, you, we y they se dice «don't», no «doesn't».";
    for (let i = 0; i < Math.min(TN.length, WN.length); i++) {
      const a = TN[i], b = WN[i];
      if (a === b) continue;
      const antes = TN.slice(0, i);
      const trasDoes = antes.includes("does") || (antes.includes("not") && antes.includes("does"));
      if (trasDoes && (b === a + "s" || b === a + "es" || (a.endsWith("y") && b === a.slice(0, -1) + "ies") || (a === "have" && b === "has")))
        return "Después de «doesn't» o «does», el verbo va sin -s: She doesn't work.";
      const sujeto = antes.filter((x) => ["he", "she", "it", "i", "you", "we", "they"].includes(x)).pop();
      if (["he", "she", "it"].includes(sujeto) && !trasDoes) {
        if (a === "has" && b === "have") return "Con he, she e it, «have» cambia a «has»: She has a car.";
        if (a === b + "s" || a === b + "es" || (a.endsWith("ies") && b === a.slice(0, -3) + "y"))
          return "Con he, she e it el verbo lleva -s: she lives, he works.";
      }
      if (["i", "you", "we", "they"].includes(sujeto) && (b === a + "s" || b === a + "es"))
        return "Con I, you, we y they el verbo va tal cual, sin -s.";
      break;
    }
    if (pregunta && ["am", "are", "is"].includes(TN[0]) && WN[1] === TN[0] && WN[0] === TN[1])
      return "Para preguntar con to be, el verbo va delante: Are you tired?";
    if (pregunta && ["do", "does"].includes(TN[0]) && !["do", "does"].includes(WN[0]))
      return "Para preguntar en presente se pone «do» o «does» delante: Do you work here?";
    // Mismas palabras en otro orden
    if (mismoGrupo(T, W)) {
      const adv = T.find((x) => FRECUENCIA.includes(x));
      if (adv && T.indexOf(adv) !== W.indexOf(adv))
        return "always, usually, often, sometimes y never van antes del verbo, pero después de to be: I am never late.";
      for (let i = 0; i < W.length - 1; i++) {
        if (ADJETIVOS.includes(W[i + 1]) && T.indexOf(W[i + 1]) !== -1 && T[T.indexOf(W[i + 1]) + 1] === W[i])
          return "El adjetivo va antes del sustantivo: a quiet street.";
      }
    }
    if (DIAS_SEMANA.some((d) => tn.includes(" on " + d + " ")) && DIAS_SEMANA.some((d) => / (in|at) /.test(wn) && wn.includes(" " + d + " ")) && !/ on /.test(wn))
      return "Con los días de la semana se usa «on»: on Monday.";
    if (/ in the (morning|afternoon|evening) /.test(tn) && / (on|at) the (morning|afternoon|evening) /.test(wn))
      return "Con las partes del día se usa «in the»: in the morning.";
    if (/ at night /.test(tn) && / (in|on) the night /.test(wn)) return "Se dice «at night», sin «the».";
    return null;
  }

  // Corrige, guarda y enseña la respuesta (con pronunciación, significado y audio)
  function corregir(paso, acierto, botonElegido, zona, escrito) {
    const ex = paso.ex;
    const t = ex.t;
    const info = responder(t.id, acierto, paso.pista);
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
    contenedor.querySelectorAll(".fila-pista button").forEach((b) => { b.disabled = true; });

    if (paso.examen && !acierto) S.fallos.push(t.id);
    // Si fallas, se vuelve a preguntar más adelante en esta sesión (en el examen, no)
    if (!acierto && !paso.examen) {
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

    // Por qué: solo si hay una regla clara
    const regla = !acierto ? explicarError(t.en, escrito || paso.elegida || "") : null;
    let notaCaja = null;
    if (acierto && paso.pista) notaCaja = "Con pista: hoy no sube de caja. Mañana la repasas otra vez.";
    else if (acierto && info.subio) notaCaja = "Sube a la caja " + info.caja + " · próximo repaso " + cuandoTexto(info.proximo) + ".";

    poner(zona, 
      h("div", { class: "correccion " + (acierto ? "bien celebra" : "mal"), role: "status" },
        h("p", { class: "correccion-titulo" },
          h("span", { class: "marca", svg: acierto ? ICONOS.bien : ICONOS.mal }),
          acierto ? alAzar(["¡Correcto!", "¡Muy bien!", "¡Eso es!", "¡Perfecto!"]) : "Casi. La respuesta es:"),
        extra,
        fichaElemento(t, ex.modo === "dibujo" ? { sinDibujo: true } : null),
        regla ? h("p", { class: "explicacion" }, h("strong", { text: "Por qué: " }), regla) : null,
        notaCaja ? h("p", { class: "nota", text: notaCaja }) : null,
        !acierto ? h("p", { class: "nota", text: paso.examen ? "Vuelve a la caja 1: la repasarás mañana." : "Te la volveré a preguntar en un momento." }) : null,
        h("button", { class: "boton primario grande ancho", type: "button", onclick: siguientePaso }, "Continuar")
      )
    );
    hablar(t.en, false);
    const continuar = $(".correccion .boton.primario", zona);
    zona.scrollIntoView({ block: "nearest" });
    continuar.focus({ preventScroll: true });
  }

  function pintarResumen() {
    if (S.examen) return pintarResultadoExamen();
    const hoyCuenta = respuestasHoy() >= RESPUESTAS_PARA_RACHA;
    const racha = rachaVisible();
    const siguiente = siguienteDia();
    const diasNuevos = [...S.diasHechos].map((id) => DIA[id]);
    const acciones = [];
    if (S.soloRepasos) {
      // Con demasiados repasos no se ofrece contenido nuevo
    } else if (S.tema) {
      const tema = S.tema;
      const b = siguienteBloque(tema);
      if (b !== null) acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pila.pop(); empezarLeccion(tema, b); } },
        "Seguir con este tema"));
    } else if (siguiente && siguiente.dialogo && !siguiente.bloques.length && !estadoDia(siguiente).dialogo) {
      acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pila.pop(); abrirDialogo(siguiente); } },
        "Practicar el diálogo del " + nombreDia(siguiente).toLowerCase()));
    } else if (siguiente && siguienteBloque(siguiente) !== null) {
      acciones.push(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pila.pop(); empezarLeccion(siguiente, siguienteBloque(siguiente)); } },
        "Seguir aprendiendo"));
    }
    const examen = examenPendiente();
    if (examen !== null) {
      acciones.unshift(h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { salirDeSesion(); empezarExamen(examen); } },
        "📝 Hacer el examen de la semana " + examen));
    }
    acciones.push(h("button", { class: "boton secundario grande ancho", type: "button", onclick: salirDeSesion }, "Terminar"));

    if (diasNuevos.length) setTimeout(lanzarConfeti, 60);
    return h("div", { class: "pagina sesion" },
      h("div", { class: "contenido-sesion entrar resumen" + (diasNuevos.length ? " dia-terminado" : "") },
        diasNuevos.length
          ? h("span", { class: "resumen-fiesta", "aria-hidden": "true", text: "🎉" })
          : h("span", { class: "icono resumen-icono", svg: ICONOS.bien }),
        h("h2", { class: "titulo-grande", text: diasNuevos.length ? S.tema ? "¡Tema terminado!" : "¡Día terminado!" : "Sesión terminada" }),
        h("section", { class: "cifras" },
          cifra(String(S.respuestas), "respuestas"),
          cifra(String(S.aciertos), "aciertos"),
          cifra(String(S.nuevas.size), "nuevas")
        ),
        diasNuevos.length ? h("p", { class: "nota destacada", text: "Has terminado: " + diasNuevos.map((d) => nombreDia(d) + " · " + d.titulo).join(", ") }) : null,
        h("p", { class: "nota", text: hoyCuenta
          ? "Hoy ya cuenta para tu racha: " + racha.dias + (racha.dias === 1 ? " día seguido." : " días seguidos.")
          : "Con " + (RESPUESTAS_PARA_RACHA - respuestasHoy()) + " respuestas más, hoy contará para tu racha." }),
        S.soloRepasos ? h("p", { class: "nota destacada", text: textoSoloRepasos(pendientes().length) }) : null,
        h("div", { class: "acciones" }, acciones),
        propuestaSituacion()
      )
    );
  }

  function textoSoloRepasos(n) {
    return n > LIMITE_NUEVO
      ? "Hoy solo repasos: tienes " + n + " pendientes. Así no se te acumulan. Cuando tengas " + LIMITE_NUEVO + " o menos, vuelve el contenido nuevo."
      : "Ya tienes " + n + " repasos pendientes: en la próxima sesión vuelve el contenido nuevo.";
  }

  function pintarResultadoExamen() {
    const n = S.examen, total = S.pasos.length, aciertos = S.aciertos;
    const aprobado = aciertos >= APROBADO_EXAMEN;
    const antes = P.examenes[n];
    if (!S.guardado) {
      S.guardado = true;
      P.examenes[n] = { fecha: hoy(), aciertos, total, aprobado: aprobado || Boolean(antes && antes.aprobado), mejor: Math.max(aciertos, antes ? antes.mejor : 0) };
      guardar();
      if (aprobado) setTimeout(lanzarConfeti, 60);
    }
    // Qué días repasar: los de las preguntas falladas
    const cuenta = {};
    for (const id of S.fallos) for (const d of tarjeta(id).dias) if (DIA[d].semana === n && DIA[d].numero) cuenta[d] = (cuenta[d] || 0) + 1;
    const dias = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a] || DIAS.indexOf(DIA[a]) - DIAS.indexOf(DIA[b])).map((d) => DIA[d]);
    return h("div", { class: "pagina sesion" },
      h("div", { class: "contenido-sesion entrar resumen resultado-examen", "data-resultado": aprobado ? "aprobado" : "suspenso" },
        aprobado ? h("span", { class: "resumen-fiesta", "aria-hidden": "true", text: "🎉" }) : h("span", { class: "resumen-fiesta", "aria-hidden": "true", text: "📝" }),
        h("h2", { class: "titulo-grande", text: aprobado ? "¡Semana " + n + " aprobada!" : "Semana " + n + ": casi" }),
        h("p", { class: "racha-num" }, h("strong", { text: aciertos + " de " + total }), " bien · se aprueba con " + APROBADO_EXAMEN),
        S.fallos.length ? h("p", { class: "nota", text: "Lo que has fallado vuelve a la caja 1: lo repasarás mañana." }) : null,
        !aprobado && dias.length ? h("section", { class: "repasar-dias" },
          h("p", { class: "sobretitulo", text: "Te conviene repasar" }),
          ...dias.map((d) => h("button", { class: "tarjeta atajo", type: "button", onclick: () => { salirDeSesion(); empezarRepasoDia(d); } },
            h("span", { class: "atajo-titulo", text: nombreDia(d) + " · " + d.titulo }),
            h("span", { class: "atajo-texto", text: cuenta[d.id] + (cuenta[d.id] === 1 ? " fallo" : " fallos") }),
            h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })))) : null,
        !aprobado ? h("p", { class: "nota", text: "No pasa nada: puedes seguir con el curso y repetir el examen cuando quieras desde Curso." }) : null,
        h("div", { class: "acciones" },
          !aprobado ? h("button", { class: "boton secundario grande ancho", type: "button", onclick: () => { salirDeSesion(); empezarExamen(n); } }, "Repetir el examen") : null,
          h("button", { class: "boton primario grande ancho", type: "button", onclick: salirDeSesion }, "Terminar"))
      )
    );
  }

  // Al terminar la sesión: una situación sin hacer (y el repaso de las falladas, si toca)
  function propuestaSituacion() {
    const repaso = situacionesParaRepasar();
    const escena = situacionSinHacer();
    if (!repaso.length && !escena) return null;
    const ir = (abrir) => () => { salirDeSesion(); abrir(); };
    return h("section", { class: "propuesta" },
      h("p", { class: "sobretitulo", text: "Para terminar, una situación" }),
      repaso.length ? h("button", { class: "tarjeta atajo", type: "button", onclick: ir(abrirRepasoSituaciones) },
        h("span", { class: "atajo-etiqueta", text: "Repaso" }),
        h("span", { class: "atajo-titulo", text: "💬 " + repaso.length + (repaso.length === 1 ? " pregunta que fallaste" : " preguntas que fallaste") }),
        h("span", { class: "atajo-texto", text: "De las situaciones. Vuelven hasta que las aciertes." }),
        h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })) : null,
      escena ? h("button", { class: "tarjeta atajo", type: "button", onclick: ir(() => abrirSituacion(escena)) },
        h("span", { class: "atajo-etiqueta", text: "Sin hacer · " + LUGARES[escena.lugar].nombre }),
        h("span", { class: "atajo-titulo", text: LUGARES[escena.lugar].emoji + " " + escena.titulo }),
        h("span", { class: "atajo-texto", text: escena.escena }),
        h("span", { class: "atajo-flecha", "aria-hidden": "true", text: "›" })) : null
    );
  }

  /* ================== 8. DIÁLOGOS ================== */

  let D = null;
  function abrirDialogo(dia, enSesion) {
    pedirGuardadoPersistente();
    D = { dia, rol: null, i: 0, ocultar: false, terminado: false, turno: 0, enSesion: Boolean(enSesion && S) };
    abrirPantalla(pintarDialogo);
  }
  function repintarDialogo() { repintarPantalla(pintarDialogo()); }
  function volverASesion() {
    if (D && D.diaNuevo && S) S.diasHechos.add(D.dia.id);
    D = null;
    if (Voz.hay) speechSynthesis.cancel();
    if (S) S.i++;
    cerrarPantalla();
  }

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
      anadir(pagina, 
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
    anadir(pagina, h("ul", { class: "conversacion" }, visibles.map((l, n) => burbuja(l, l.quien === D.rol, n === D.i && !D.terminado))));

    if (D.terminado) {
      anadir(pagina, h("div", { class: "tarjeta fin-dialogo" },
        h("p", { class: "correccion-titulo" }, h("span", { class: "marca", svg: ICONOS.bien }), D.diaNuevo ? "¡Día terminado! 🎉" : "¡Diálogo terminado!"),
        h("p", { class: "nota", text: "Prueba ahora con el otro papel o con el texto oculto." }),
        h("div", { class: "acciones" },
          // Dentro de la sesión de hoy: se vuelve a la sesión para ver el resumen
          D.enSesion ? h("button", { class: "boton primario grande ancho", type: "button", onclick: volverASesion }, "Continuar") : null,
          h("button", { class: "boton " + (D.enSesion ? "secundario" : "primario grande") + " ancho", type: "button", onclick: () => empezarDialogo(D.rol === "A" ? "B" : "A") }, "Cambiar de papel"),
          h("button", { class: "boton secundario ancho", type: "button", onclick: () => empezarDialogo(D.rol) }, "Repetir"),
          D.enSesion ? null : h("button", { class: "boton texto ancho", type: "button", onclick: salir }, "Volver"))
      ));
    } else {
      const ultima = D.i >= dlg.lineas.length - 1;
      anadir(pagina, h("div", { class: "pie-sesion fijo" },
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
      anadir(li, h("p", { class: "tu-turno", text: "Tu turno: dilo en voz alta" }), barra, listo, escuchar);
    } else {
      anadir(li, botonesAudio(l.en));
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
      D.diaNuevo = marcarDialogo(D.dia);
      repintarDialogo();
      if (D.diaNuevo) lanzarConfeti();
      return;
    }
    D.i++;
    repintarDialogo();
    hablarLineaActual();
    const ultima = $("#pantalla .burbuja.actual");
    if (ultima) ultima.scrollIntoView({ block: "center" });
  }

  /* ================== 9. SITUACIONES ================== */

  // Frases del curso (tarjetas y diálogos), para completar las de las escenas
  const claveFrase = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?]+$/, "").trim();
  const FRASES_CURSO = new Map();
  for (const t of TARJETAS.values()) FRASES_CURSO.set(claveFrase(t.en), t);
  for (const d of DIAS) if (d.dialogo) for (const l of d.dialogo.lineas) if (!FRASES_CURSO.has(claveFrase(l.en))) FRASES_CURSO.set(claveFrase(l.en), l);

  // "inglés | pronunciación | significado", o solo el inglés si la frase es del curso
  function leerFrase(texto) {
    const partes = texto.split("|").map((x) => x.trim());
    if (partes.length === 3 && partes.every(Boolean)) {
      return { en: partes[0], pron: partes[1], es: partes[2], deCurso: FRASES_CURSO.has(claveFrase(partes[0])) };
    }
    const delCurso = FRASES_CURSO.get(claveFrase(partes[0]));
    if (!delCurso) throw new Error("Situaciones: falta la pronunciación de «" + partes[0] + "»");
    return { id: delCurso.id, en: delCurso.en, pron: delCurso.pron, es: delCurso.es, deCurso: true };
  }

  const LUGARES = {
    bar: { nombre: "En el bar", emoji: "🍺" },
    tienda: { nombre: "En la tienda", emoji: "🛍️" },
    hotel: { nombre: "En el hotel", emoji: "🏨" },
    calle: { nombre: "En la calle", emoji: "🗺️" },
    entrevista: { nombre: "En una entrevista", emoji: "💼" },
    amigos: { nombre: "Con amigos", emoji: "🎉" }
  };

  const SITUACIONES = (window.CURSO_SITUACIONES || []).map((s) => ({
    id: s.id, lugar: s.lugar, titulo: s.titulo, escena: s.escena,
    pasos: s.pasos.map((p) => ({
      dicen: leerFrase(p.dicen),
      porque: p.porque,
      opciones: p.opciones.map((o) => Object.assign(leerFrase(o.replace(/^\+/, "")), { buena: o.startsWith("+") }))
    }))
  }));
  const situacionesHechas = () => SITUACIONES.filter((s) => P.situaciones && P.situaciones[s.id]).length;


  function pintarSituaciones() {
    const v = $("#vista-situaciones");
    const grupos = Object.keys(LUGARES).map((clave) => ({ clave, escenas: SITUACIONES.filter((s) => s.lugar === clave) }))
      .filter((g) => g.escenas.length);
    poner(v, 
      h("header", { class: "cabecera" },
        h("h1", { text: "Situaciones" }),
        h("p", { class: "subtitulo", text: "Escenas cortas del trabajo, de la calle y con amigos. Te dicen algo en inglés y eliges qué responderías." })
      ),
      h("p", { class: "nota", text: situacionesHechas() + " de " + SITUACIONES.length + " escenas hechas" }),
      ...grupos.map((g) => h("section", { class: "semana" },
        h("h2", { class: "semana-titulo" },
          h("span", { class: "semana-num", text: LUGARES[g.clave].emoji + " " + LUGARES[g.clave].nombre })),
        h("ul", { class: "lista-dias" }, g.escenas.map((s) => {
          const r = P.situaciones[s.id];
          return h("li", {},
            h("button", { class: "fila-dia" + (r ? " hecho" : ""), type: "button", onclick: () => abrirSituacion(s) },
              h("span", { class: "dia-num emoji", "aria-hidden": "true" }, r ? h("span", { class: "icono", svg: ICONOS.bien }) : LUGARES[s.lugar].emoji),
              h("span", { class: "dia-textos" },
                h("span", { class: "dia-nombre", text: s.titulo }),
                h("span", { class: "dia-detalle", text: s.pasos.length + " preguntas" + (r ? " · Hecha · mejor resultado " + r.mejor + " de " + r.total : "") })
              ),
              h("span", { class: "flecha", "aria-hidden": "true", text: "›" })
            ));
        }))
      ))
    );
  }

  // Preguntas falladas: vuelven al día siguiente (y otra vez si se fallan)
  function situacionesParaRepasar() {
    const d = hoy();
    return Object.entries(P.repasoSituaciones || {})
      .filter(([, fecha]) => fecha <= d)
      .map(([clave]) => {
        const [id, k] = clave.split(":");
        const s = SITUACIONES.find((x) => x.id === id);
        return s && s.pasos[Number(k)] ? { s, k: Number(k) } : null;
      })
      .filter(Boolean)
      .sort((a, b) => SITUACIONES.indexOf(a.s) - SITUACIONES.indexOf(b.s) || a.k - b.k);
  }
  const situacionSinHacer = () => SITUACIONES.find((x) => !P.situaciones[x.id]) || null;

  let SIT = null;
  function empezarSituacion(items, escena) {
    pedirGuardadoPersistente();
    SIT = { items, escena, i: 0, aciertos: 0, elegida: null, orden: items.map((it) => mezclar(it.s.pasos[it.k].opciones)) };
    abrirPantalla(pintarSituacion);
    // Se abre con un toque: la primera frase ya puede sonar sola
    hablarDicen();
  }
  function abrirSituacion(escena) {
    empezarSituacion(escena.pasos.map((_, k) => ({ s: escena, k })), escena);
  }
  function abrirRepasoSituaciones() {
    const items = situacionesParaRepasar();
    if (items.length) empezarSituacion(items, null);
  }
  function repintarSituacion() { repintarPantalla(pintarSituacion()); }

  function pintarSituacion() {
    const actual = SIT.items[Math.min(SIT.i, SIT.items.length - 1)];
    const s = actual.s;
    const soloEscuchar = Boolean(leerAjustes().soloEscuchar);
    const salir = () => { SIT = null; if (Voz.hay) speechSynthesis.cancel(); cerrarPantalla(); };
    const botonModo = h("button", {
      class: "boton pequeno texto", type: "button", "aria-pressed": soloEscuchar ? "true" : "false",
      onclick: () => { guardarAjuste("soloEscuchar", !soloEscuchar); repintarSituacion(); }
    }, soloEscuchar ? "Ver texto" : "Solo escuchar");
    const pagina = h("div", { class: "pagina situacion" },
      cabecera(LUGARES[s.lugar].nombre, salir, "Salir de la escena", botonModo),
      h("h2", { class: "titulo-dia", text: s.titulo }),
      ILU.escenas[s.id] ? h("div", { class: "escena-ilu", "aria-hidden": "true", svg: svgIlu(ILU.escenas[s.id], 320, 160) }) : null,
      h("section", { class: "regla escena" },
        h("p", { class: "sobretitulo", text: "La escena" }),
        h("p", { text: s.escena })
      )
    );

    if (SIT.i >= SIT.items.length && !SIT.escena) {
      const total = SIT.items.length;
      const quedan = situacionesParaRepasar().length;
      if (SIT.aciertos === total) setTimeout(lanzarConfeti, 60);
      anadir(pagina, h("div", { class: "tarjeta fin-dialogo resumen-escena" },
        h("p", { class: "correccion-titulo" }, h("span", { class: "marca", svg: ICONOS.bien }), "Repaso terminado"),
        h("p", { class: "racha-num" }, h("strong", { text: SIT.aciertos + " de " + total }), " respuestas buenas"),
        h("p", { class: "nota", text: SIT.aciertos === total
          ? "Todas bien: ya no vuelven a salir."
          : "Las que has fallado vuelven mañana. Las acertadas ya no salen más." }),
        h("div", { class: "acciones" },
          quedan ? h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pila.pop(); abrirRepasoSituaciones(); } }, "Repasar otra vez") : null,
          h("button", { class: "boton texto ancho", type: "button", onclick: salir }, "Volver"))
      ));
      return pagina;
    }

    if (SIT.i >= SIT.items.length) {
      const total = s.pasos.length;
      const antes = P.situaciones[s.id];
      P.situaciones[s.id] = { hecha: hoy(), aciertos: SIT.aciertos, total, mejor: Math.max(SIT.aciertos, antes ? antes.mejor : 0) };
      guardar();
      const perfecta = SIT.aciertos === total;
      if (perfecta) setTimeout(lanzarConfeti, 60);
      const siguiente = SITUACIONES[(SITUACIONES.indexOf(s) + 1) % SITUACIONES.length];
      anadir(pagina, h("div", { class: "tarjeta fin-dialogo resumen-escena" },
        h("p", { class: "correccion-titulo" }, h("span", { class: "marca", svg: ICONOS.bien }),
          perfecta ? "¡Escena perfecta!" : "Escena terminada"),
        h("p", { class: "racha-num" }, h("strong", { text: SIT.aciertos + " de " + total }), " respuestas buenas"),
        h("p", { class: "nota", text: perfecta ? "Lo has entendido todo." : "Repítela cuando quieras: así se queda mejor." }),
        h("div", { class: "acciones" },
          h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pila.pop(); abrirSituacion(siguiente); } }, "Siguiente escena"),
          h("button", { class: "boton secundario ancho", type: "button", onclick: () => { pila.pop(); abrirSituacion(s); } }, "Repetir"),
          h("button", { class: "boton texto ancho", type: "button", onclick: salir }, "Volver"))
      ));
      return pagina;
    }

    const paso = s.pasos[actual.k];
    const respondido = SIT.elegida !== null;
    const verTexto = !soloEscuchar || respondido;
    anadir(pagina, 
      h("p", { class: "sobretitulo", text: (SIT.escena ? "Pregunta " : "Repaso de lo que fallaste · ") + (SIT.i + 1) + " de " + SIT.items.length }),
      h("div", { class: "burbuja otra dicen" + (verTexto ? "" : " escondida") },
        h("p", { class: "quien", text: "Te dicen:" }),
        verTexto ? h("p", { class: "en", lang: "en", text: paso.dicen.en }) : h("p", { class: "oculto-aviso visible", text: "Escucha con atención" }),
        verTexto ? h("p", { class: "pron" }, h("span", { class: "etiqueta-pron", text: "Se dice " }), paso.dicen.pron) : null,
        verTexto ? h("p", { class: "es", text: paso.dicen.es }) : null,
        botonesAudio(paso.dicen.en)
      ),
      h("p", { class: "sobretitulo", text: "¿Qué respondes?" })
    );
    const opciones = h("div", { class: "opciones" + (respondido ? " respondido" : "") });
    for (const o of SIT.orden[SIT.i]) {
      const elegida = SIT.elegida === o;
      const b = h("button", {
        class: "opcion" + (respondido && o.buena ? " correcta" : "") + (respondido && elegida && !o.buena ? " incorrecta" : ""),
        type: "button", lang: "en", disabled: respondido,
        onclick: () => elegirEnSituacion(o)
      },
        respondido && (o.buena || elegida) ? h("span", { class: "marca", svg: o.buena ? ICONOS.bien : ICONOS.mal, "aria-label": o.buena ? "La buena" : "Tu respuesta" }) : null,
        h("span", { class: "opcion-texto", text: o.en }),
        h("span", { class: "opcion-pron", text: o.pron }),
        h("span", { class: "opcion-detalle", text: o.es })
      );
      anadir(opciones, b);
    }
    anadir(pagina, opciones);

    if (respondido) {
      const buena = paso.opciones.find((o) => o.buena);
      const acierto = SIT.elegida.buena;
      anadir(pagina, h("div", { class: "correccion " + (acierto ? "bien celebra" : "mal"), role: "status" },
        h("p", { class: "correccion-titulo" },
          h("span", { class: "marca", svg: acierto ? ICONOS.bien : ICONOS.mal }),
          acierto ? "¡Bien dicho!" : "Mejor así:"),
        fichaElemento(buena),
        h("p", { class: "explicacion" }, h("strong", { text: "Por qué: " }), paso.porque),
        acierto ? null : h("p", { class: "nota", text: "Esta pregunta vuelve a salir mañana." }),
        h("button", {
          class: "boton primario grande ancho", type: "button",
          onclick: () => { SIT.i++; SIT.elegida = null; repintarSituacion(); hablarDicen(); }
        }, SIT.i + 1 < SIT.items.length ? "Siguiente" : "Ver resultado")
      ));
    }
    return pagina;
  }

  function hablarDicen() {
    if (!SIT || SIT.i >= SIT.items.length || !audioUsable()) return;
    const it = SIT.items[SIT.i];
    hablar(it.s.pasos[it.k].dicen.en, false, { silencioso: true });
  }

  function elegirEnSituacion(opcion) {
    if (SIT.elegida) return;
    const it = SIT.items[SIT.i];
    const clave = it.s.id + ":" + it.k;
    SIT.elegida = opcion;
    if (opcion.buena) {
      SIT.aciertos++;
      // Acertada en su día de repaso (o después): ya no vuelve
      if (P.repasoSituaciones[clave] && P.repasoSituaciones[clave] <= hoy()) delete P.repasoSituaciones[clave];
    } else {
      P.repasoSituaciones[clave] = sumarDias(hoy(), 1);
    }
    contarRespuesta(hoy());
    guardar();
    repintarSituacion();
    const buena = it.s.pasos[it.k].opciones.find((o) => o.buena);
    hablar(buena.en, false);
    const zona = $("#pantalla .correccion");
    if (zona) zona.scrollIntoView({ block: "nearest" });
  }

  /* ================== 10. MODO ESCUCHAR ================== */
  // Suena seguido: inglés → pausa para repetir → inglés despacio → significado en español

  function listaDificiles() {
    return Object.entries(P.tarjetas)
      .filter(([, t]) => t.fallos > 0)
      .sort((a, b) => b[1].fallos - a[1].fallos || a[1].caja - b[1].caja)
      .slice(0, 20)
      .map(([id]) => tarjeta(id));
  }

  function abrirModoEscuchar(origen) {
    pedirGuardadoPersistente();
    if (origen) {
      const elementos = origen.tipo === "dificiles"
        ? listaDificiles()
        : origen.dia.elementos.map(tarjeta).concat(origen.dia.dialogo ? origen.dia.dialogo.lineas : []);
      const titulo = origen.tipo === "dificiles" ? "Mis palabras difíciles" : nombreDia(origen.dia) + " · " + origen.dia.titulo;
      if (!elementos.length) {
        mostrarAviso("Todavía no tienes palabras difíciles. ¡Bien!");
        return;
      }
      E = { titulo, elementos, i: 0, fase: "listo", pausado: true, turno: 0 };
      abrirPantalla(pintarEscucha);
      return;
    }
    abrirPantalla(pintarElegirEscucha);
  }

  function pintarElegirEscucha() {
    const dificiles = listaDificiles();
    return h("div", { class: "pagina" },
      cabecera("Modo escuchar", cerrarPantalla, "Volver"),
      h("h2", { class: "titulo-dia", text: "Escucha y repite" }),
      h("p", { class: "nota", text: "Suena cada frase en inglés, te deja tiempo para repetirla en voz alta, la repite despacio y te dice el significado en español. Ideal con auriculares." }),
      h("button", {
        class: "fila-dia" + (dificiles.length ? "" : " apagada"), type: "button",
        onclick: () => abrirModoEscuchar({ tipo: "dificiles" })
      },
        h("span", { class: "dia-num emoji", "aria-hidden": "true", text: "⭐" }),
        h("span", { class: "dia-textos" },
          h("span", { class: "dia-nombre", text: "Mis palabras difíciles" }),
          h("span", { class: "dia-detalle", text: dificiles.length ? dificiles.length + " elementos" : "Aún no hay: aparecen cuando fallas algo" })),
        h("span", { class: "flecha", "aria-hidden": "true", text: "›" })),
      ...CURSO.semanas.map((sem) => h("section", { class: "semana" },
        h("h3", { class: "semana-titulo" }, h("span", { class: "semana-num", text: "Semana " + sem.numero }), h("span", { text: sem.titulo })),
        h("ul", { class: "lista-dias" }, sem.dias.map((d) => h("li", {},
          h("button", { class: "fila-dia", type: "button", onclick: () => abrirModoEscuchar({ tipo: "dia", dia: d }) },
            h("span", { class: "dia-num", "aria-hidden": "true", text: d.numero || "+" }),
            h("span", { class: "dia-textos" },
              h("span", { class: "dia-nombre", text: nombreDia(d) + " · " + d.titulo }),
              h("span", { class: "dia-detalle", text: (d.elementos.length ? d.elementos.length + " elementos" : "") + (d.dialogo ? (d.elementos.length ? " + " : "") + "diálogo" : "") })),
            h("span", { class: "flecha", "aria-hidden": "true", text: "›" })))))
      )),
      h("section", { class: "semana" },
        h("h3", { class: "semana-titulo" }, h("span", { class: "semana-num", text: "Frases por temas" })),
        h("ul", { class: "lista-dias" }, TEMAS.map((d) => h("li", {},
          h("button", { class: "fila-dia", type: "button", onclick: () => abrirModoEscuchar({ tipo: "dia", dia: d }) },
            h("span", { class: "dia-num emoji", "aria-hidden": "true", text: d.emoji }),
            h("span", { class: "dia-textos" },
              h("span", { class: "dia-nombre", text: d.titulo }),
              h("span", { class: "dia-detalle", text: d.elementos.length + " elementos" })),
            h("span", { class: "flecha", "aria-hidden": "true", text: "›" }))))))
    );
  }

  let E = null;
  const TEXTO_FASE = {
    listo: "Pulsa «Empezar» para escuchar",
    en: "Escucha",
    repite: "Ahora repítelo en voz alta",
    lento: "Otra vez, despacio",
    es: "Significado",
    pausa: "En pausa",
    fin: "¡Terminado!"
  };

  function pintarEscucha() {
    const it = E.elementos[E.i];
    const salir = () => { detenerEscucha(); E = null; cerrarPantalla(); };
    const tiempoRepetir = Math.min(7000, 1800 + palabras(it.en).length * 450);
    const fase = E.pausado && E.fase !== "listo" && E.fase !== "fin" ? "pausa" : E.fase;
    const enMarcha = !E.pausado && E.fase !== "fin";
    return h("div", { class: "pagina escucha" },
      cabecera("Modo escuchar", salir, "Salir del modo escuchar"),
      h("p", { class: "sobretitulo", text: E.titulo }),
      h("div", { class: "barra-avance", role: "progressbar", "aria-label": "Avance", "aria-valuemin": "0", "aria-valuemax": String(E.elementos.length), "aria-valuenow": String(E.i + 1) },
        h("span", { style: "width:" + ((E.i + 1) / E.elementos.length * 100) + "%" })),
      h("p", { class: "nota", text: (E.i + 1) + " de " + E.elementos.length }),
      h("div", { class: "tarjeta" }, fichaEscucha(it)),
      h("p", { class: "fase fase-" + fase, "aria-live": "polite", text: TEXTO_FASE[fase] }),
      fase === "repite" ? h("div", { class: "barra-turno" }, h("span", { style: "animation-duration:" + tiempoRepetir + "ms" })) : null,
      h("div", { class: "controles" },
        h("button", { class: "boton secundario control", type: "button", onclick: repetirEscucha, "aria-label": "Repetir esta frase" },
          h("span", { "aria-hidden": "true", text: "↺" }), "Repetir"),
        h("button", { class: "boton primario control principal", type: "button", onclick: alternarEscucha },
          E.fase === "listo" ? "Empezar" : E.fase === "fin" ? "Otra vez" : enMarcha ? "Pausa" : "Seguir"),
        h("button", { class: "boton secundario control", type: "button", onclick: siguienteEscucha, "aria-label": "Siguiente frase", disabled: E.i >= E.elementos.length - 1 },
          "Siguiente", h("span", { "aria-hidden": "true", text: "›" }))
      )
    );
  }
  function repintarEscucha() { if (E) repintarPantalla(pintarEscucha()); }

  // El español va tapado hasta la fase «Significado» (o hasta tocar «Ver significado»)
  function fichaEscucha(it) {
    const ficha = fichaElemento(it, { grande: true, sinAudio: true });
    const verEs = E.verEs === E.i || E.fase === "es" || E.fase === "fin";
    const es = $(".es", ficha);
    if (es && !verEs) {
      es.replaceWith(h("button", {
        class: "tapa-es", type: "button", "aria-label": "Ver el significado en español",
        onclick: () => { E.verEs = E.i; repintarEscucha(); }
      }, h("span", { class: "tapa-relleno", "aria-hidden": "true", text: "••••••" }), h("span", { text: "Ver significado" })));
    }
    return ficha;
  }

  // Cada cambio de fase lleva un número de turno: lo que llega tarde se ignora
  function faseEscucha(fase) {
    if (!E) return;
    const turno = ++E.turno;
    E.fase = fase;
    E.pausado = false;
    repintarEscucha();
    const it = E.elementos[E.i];
    const luego = (siguiente, espera) => () => {
      setTimeout(() => { if (E && E.turno === turno && !E.pausado) faseEscucha(siguiente); }, espera);
    };
    if (fase === "en") hablar(it.en, false, { alTerminar: luego("repite", 250), silencioso: true });
    else if (fase === "repite") luego("lento", Math.min(7000, 1800 + palabras(it.en).length * 450))();
    else if (fase === "lento") hablar(it.en, true, { alTerminar: luego("es", 350), silencioso: true });
    else if (fase === "es") hablar(it.es, false, { idioma: "es", alTerminar: luego("avanzar", 900), silencioso: true });
    else if (fase === "avanzar") {
      if (E.i < E.elementos.length - 1) {
        E.i++;
        faseEscucha("en");
      } else {
        E.fase = "fin";
        E.pausado = true;
        repintarEscucha();
      }
    }
  }
  function detenerEscucha() {
    if (!E) return;
    E.turno++;
    E.pausado = true;
    if (Voz.hay) speechSynthesis.cancel();
  }
  function alternarEscucha() {
    if (E.fase === "fin") { E.i = 0; E.verEs = null; faseEscucha("en"); return; }
    if (E.fase === "listo") { faseEscucha("en"); return; }
    if (E.pausado) { faseEscucha(E.fase === "avanzar" ? "en" : E.fase); return; }
    detenerEscucha();
    repintarEscucha();
  }
  function repetirEscucha() { detenerEscucha(); faseEscucha("en"); }
  function siguienteEscucha() {
    detenerEscucha();
    if (E.i < E.elementos.length - 1) E.i++;
    faseEscucha("en");
  }

  /* ================== 11. CELEBRACIONES ================== */

  const movimientoReducido = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Confeti corto y propio (sin personajes). Con "reducir movimiento", no se lanza.
  function lanzarConfeti() {
    if (movimientoReducido()) return;
    const lienzo = h("canvas", { class: "confeti", "aria-hidden": "true" });
    document.body.append(lienzo);
    const escala = window.devicePixelRatio || 1;
    const ancho = innerWidth, alto = innerHeight;
    lienzo.width = ancho * escala;
    lienzo.height = alto * escala;
    const ctx = lienzo.getContext("2d");
    if (!ctx) { lienzo.remove(); return; }
    ctx.scale(escala, escala);
    const estilo = getComputedStyle(document.documentElement);
    const colores = ["--primario", "--acento", "--bien", "--mal"].map((v) => estilo.getPropertyValue(v).trim() || "#2d47d9");
    const piezas = Array.from({ length: 90 }, () => ({
      x: ancho / 2 + (Math.random() - 0.5) * 60,
      y: alto * 0.35,
      vx: (Math.random() - 0.5) * 11,
      vy: -Math.random() * 11 - 4,
      giro: Math.random() * Math.PI,
      vg: (Math.random() - 0.5) * 0.3,
      tam: 6 + Math.random() * 6,
      color: colores[Math.floor(Math.random() * colores.length)],
      redonda: Math.random() < 0.35
    }));
    const inicio = performance.now();
    const DURACION = 1700;
    function dibujar(ahora) {
      const t = ahora - inicio;
      ctx.clearRect(0, 0, ancho, alto);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - DURACION * 0.6) / (DURACION * 0.4));
      for (const p of piezas) {
        p.vy += 0.32;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.giro += p.vg;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.giro);
        ctx.fillStyle = p.color;
        if (p.redonda) { ctx.beginPath(); ctx.arc(0, 0, p.tam / 2, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-p.tam / 2, -p.tam / 4, p.tam, p.tam / 2);
        ctx.restore();
      }
      if (t < DURACION) requestAnimationFrame(dibujar);
      else lienzo.remove();
    }
    requestAnimationFrame(dibujar);
  }

  /* ================== 12. SONIDOS DIFÍCILES ================== */

  const leerLinea = (texto) => { const [en, pron, es] = texto.split("|").map((x) => x.trim()); return { en, pron, es }; };
  const SONIDOS = (window.CURSO_SONIDOS || []).map((s) => Object.assign({}, s, {
    ejemplo: leerLinea(s.ejemplo), ejemplos: s.ejemplos.map(leerLinea)
  }));
  const PAREJAS = (window.CURSO_PAREJAS || []).map((p) => ({ sonido: p.sonido, a: leerLinea(p.a), b: leerLinea(p.b) }));
  const CLAVES_EXTRA = { numeros: "-teen lleva la fuerza al final y suena larga (thirTEEN). -ty la lleva al principio (THIRty)." };
  const claveSonido = (id) => { const s = SONIDOS.find((x) => x.id === id); return s ? s.clave : CLAVES_EXTRA[id] || ""; };

  function abrirSonidos() {
    pedirGuardadoPersistente();
    abrirPantalla(pintarSonidos);
  }

  function pintarSonidos() {
    return h("div", { class: "pagina" },
      cabecera("Sonidos difíciles", cerrarPantalla, "Volver"),
      h("p", { class: "nota", text: "Los sonidos que más cuestan a quien habla español. En cada uno verás cómo poner la boca y 5 ejemplos para escuchar y repetir." }),
      h("ul", { class: "lista-dias" }, SONIDOS.map((s) => h("li", {},
        h("button", { class: "fila-dia", type: "button", onclick: () => abrirPantalla(() => pintarSonido(s)) },
          h("span", { class: "dia-num emoji", "aria-hidden": "true", text: "👄" }),
          h("span", { class: "dia-textos" },
            h("span", { class: "dia-nombre", text: s.titulo }),
            h("span", { class: "dia-detalle" }, h("span", { lang: "en", text: s.ejemplo.en }), " · se dice " + s.ejemplo.pron + " · " + s.ejemplo.es)),
          h("span", { class: "flecha", "aria-hidden": "true", text: "›" }))))),
      h("button", { class: "boton primario grande ancho espacio-arriba", type: "button", onclick: () => abrirCualHasOido() },
        "👂 Practicar: ¿Cuál has oído?")
    );
  }

  function pintarSonido(s) {
    const parejas = PAREJAS.filter((p) => p.sonido === s.id);
    return h("div", { class: "pagina" },
      cabecera("Sonidos difíciles", cerrarPantalla, "Volver a los sonidos"),
      h("h2", { class: "titulo-dia", text: s.titulo }),
      h("section", { class: "regla" },
        h("p", { class: "sobretitulo", text: "Cómo poner la boca" }),
        h("p", { text: s.boca })),
      h("p", { class: "sobretitulo", text: "5 ejemplos · escucha y repite en voz alta" }),
      h("ul", { class: "lista-fichas" }, s.ejemplos.map((e) => h("li", {}, fichaElemento(e)))),
      parejas.length ? h("button", {
        class: "boton primario grande ancho espacio-arriba", type: "button",
        onclick: () => abrirCualHasOido(s.id)
      }, "👂 Practicar este sonido") : null
    );
  }

  // ----- «¿Cuál has oído?»: suena una de dos palabras parecidas -----
  let C = null;
  function abrirCualHasOido(sonido) {
    pedirGuardadoPersistente();
    const base = sonido ? PAREJAS.filter((p) => p.sonido === sonido) : PAREJAS;
    const rondas = [];
    // 10 rondas: si hay pocas parejas, se repiten en otro orden
    while (rondas.length < 10) rondas.push(...mezclar(base));
    C = {
      sonido, i: 0, aciertos: 0, elegida: null,
      rondas: rondas.slice(0, 10).map((p) => {
        const orden = Math.random() < 0.5 ? [p.a, p.b] : [p.b, p.a];
        return { pareja: p, opciones: orden, oida: Math.random() < 0.5 ? p.a : p.b };
      })
    };
    abrirPantalla(pintarCual);
    // Se abre con un toque: ya puede sonar
    if (audioUsable()) sonarCual(false);
  }
  const sonarCual = (despacio) => { if (C && C.i < C.rondas.length) hablar(C.rondas[C.i].oida.en, despacio); };
  function repintarCual() { repintarPantalla(pintarCual()); }

  function pintarCual() {
    const salir = () => { C = null; if (Voz.hay) speechSynthesis.cancel(); cerrarPantalla(); };
    const titulo = C.sonido ? SONIDOS.find((s) => s.id === C.sonido).titulo : "Todos los sonidos";
    const pagina = h("div", { class: "pagina cual" }, cabecera("¿Cuál has oído?", salir, "Salir del ejercicio"));
    if (!audioUsable()) {
      anadir(pagina, h("p", { class: "nota tarjeta", text: "Este ejercicio necesita una voz en inglés y este móvil no la tiene. En el iPhone: Ajustes > Accesibilidad > Contenido leído > Voces > Inglés." }));
      return pagina;
    }
    if (C.i >= C.rondas.length) {
      const perfecto = C.aciertos === C.rondas.length;
      if (C.aciertos >= C.rondas.length - 1) setTimeout(lanzarConfeti, 60);
      anadir(pagina, h("div", { class: "tarjeta fin-dialogo" },
        perfecto ? h("span", { class: "resumen-fiesta", "aria-hidden": "true", text: "🎉" }) : null,
        h("p", { class: "correccion-titulo" }, h("span", { class: "marca", svg: ICONOS.bien }), perfecto ? "¡Oído perfecto!" : "Ronda terminada"),
        h("p", { class: "racha-num" }, h("strong", { text: C.aciertos + " de " + C.rondas.length }), " acertadas"),
        h("p", { class: "nota", text: C.aciertos >= 8 ? "Tu oído distingue muy bien estos sonidos." : "Es normal al principio: el oído se entrena con práctica. Repite otra ronda mañana." }),
        h("div", { class: "acciones" },
          h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { const s = C.sonido; pila.pop(); abrirCualHasOido(s); } }, "Otra ronda"),
          h("button", { class: "boton texto ancho", type: "button", onclick: salir }, "Volver"))
      ));
      return pagina;
    }
    const r = C.rondas[C.i];
    const respondido = C.elegida !== null;
    anadir(pagina, 
      h("p", { class: "sobretitulo", text: titulo + " · " + (C.i + 1) + " de " + C.rondas.length }),
      h("div", { class: "barra-avance", role: "progressbar", "aria-label": "Avance", "aria-valuemin": "0", "aria-valuemax": String(C.rondas.length), "aria-valuenow": String(C.i) },
        h("span", { style: "width:" + (C.i / C.rondas.length * 100) + "%" })),
      h("div", { class: "tarjeta escucha-cual" },
        h("p", { class: "enunciado", text: "Escucha y elige la palabra que suena." }),
        h("div", { class: "audio audio-grande" },
          h("button", { class: "boton-audio", type: "button", "aria-label": "Escuchar otra vez", onclick: () => sonarCual(false) },
            h("span", { class: "icono", svg: ICONOS.altavoz }), h("span", { text: "Escuchar" })),
          h("button", { class: "boton-audio", type: "button", "aria-label": "Escuchar despacio", onclick: () => sonarCual(true) },
            h("span", { class: "icono", svg: ICONOS.lento }), h("span", { text: "Despacio" })))
      )
    );
    const opciones = h("div", { class: "opciones dos" + (respondido ? " respondido" : "") });
    for (const o of r.opciones) {
      const buena = o === r.oida;
      const elegida = C.elegida === o;
      anadir(opciones, h("button", {
        class: "opcion opcion-cual" + (respondido && buena ? " correcta" : "") + (respondido && elegida && !buena ? " incorrecta" : ""),
        type: "button", disabled: respondido, lang: "en",
        onclick: () => elegirCual(o)
      },
        respondido && (buena || elegida) ? h("span", { class: "marca", svg: buena ? ICONOS.bien : ICONOS.mal, "aria-label": buena ? "La que sonaba" : "Tu respuesta" }) : null,
        h("span", { class: "opcion-texto", text: o.en }),
        h("span", { class: "opcion-pron", text: "se dice " + o.pron }),
        h("span", { class: "opcion-significado", text: o.es })
      ));
    }
    anadir(pagina, opciones);
    if (respondido) {
      const acierto = C.elegida === r.oida;
      const [a, b] = r.opciones;
      anadir(pagina, h("div", { class: "correccion " + (acierto ? "bien celebra" : "mal"), role: "status" },
        h("p", { class: "correccion-titulo" }, h("span", { class: "marca", svg: acierto ? ICONOS.bien : ICONOS.mal }),
          acierto ? "¡Bien oído!" : "Sonaba otra"),
        h("p", {}, "Sonaba ", h("strong", { lang: "en", text: r.oida.en }), " (se dice " + r.oida.pron + "): " + r.oida.es + "."),
        h("p", { class: "explicacion" }, h("strong", { text: "Truco: " }), claveSonido(r.pareja.sonido)),
        h("div", { class: "comparar" },
          h("button", { class: "boton pequeno", type: "button", onclick: () => hablar(a.en, true) },
            h("span", { class: "icono", svg: ICONOS.altavoz }), h("span", { lang: "en", text: a.en })),
          h("button", { class: "boton pequeno", type: "button", onclick: () => hablar(b.en, true) },
            h("span", { class: "icono", svg: ICONOS.altavoz }), h("span", { lang: "en", text: b.en }))),
        h("button", {
          class: "boton primario grande ancho", type: "button",
          onclick: () => { C.i++; C.elegida = null; repintarCual(); sonarCual(false); }
        }, C.i + 1 < C.rondas.length ? "Siguiente" : "Ver resultado")
      ));
    }
    return pagina;
  }

  function elegirCual(opcion) {
    if (!C || C.elegida) return;
    C.elegida = opcion;
    if (opcion === C.rondas[C.i].oida) C.aciertos++;
    contarRespuesta(hoy());
    guardar();
    repintarCual();
    const zona = $("#pantalla .correccion");
    if (zona) zona.scrollIntoView({ block: "nearest" });
  }

  /* ================== 13. ARRANQUE ================== */

  function arrancar() {
    // Comprobación del contenido: debe coincidir con los totales del encargo
    for (const [nombre, esperado, cuentas] of [["Contenido", window.CURSO_TOTALES, CURSO.cuentas], ["Frases", window.FRASES_TOTALES, FRASES.cuentas]]) {
      for (const [clave, valor] of Object.entries(esperado || {})) {
        if (cuentas[clave] !== valor) console.warn(nombre + ": " + clave + " = " + cuentas[clave] + " (se esperaban " + valor + ")");
      }
    }

    document.querySelectorAll("#barra [data-vista]").forEach((b) => {
      b.addEventListener("click", () => {
        if (pila.length) { detenerEscucha(); pila.length = 0; S = null; D = null; SIT = null; E = null; C = null; mostrarPantalla(); }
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
    CURSO, TARJETAS, DIAS, TEMAS, FRASES, normalizarIngles, esCorrecta, respuestasValidas, opcionesFalsas, seConfunden,
    responder, pendientes, rachaVisible, exportar, leerCopia, hoy, sumarDias, partirEnBloques,
    explicarError, patronPista, SITUACIONES, DIBUJOS, espanolParaVoz,
    SONIDOS, PAREJAS, calidadVoz, puntosVoz, esBroma, Voz, VELOCIDADES,
    ILU, opcionesDibujo, modoRepaso, pasosDeBloque, planDeHoy, examenPendiente, textoEstadoDia, siguienteDia,
    progreso: () => P
  };

  arrancar();
})();
