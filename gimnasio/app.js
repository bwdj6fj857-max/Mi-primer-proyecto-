/* =====================================================================
   GIMNASIO · app personal para saber qué entrenar cada día.
   Todo se guarda en este móvil (localStorage, clave "gym_progreso").
   Sin servidor, sin cuentas y sin inteligencia artificial: reglas sencillas.
   ===================================================================== */
(function () {
  "use strict";

  // ---------- Utilidades ----------
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  function h(etiqueta, props, ...hijos) {
    const e = document.createElement(etiqueta);
    if (props) {
      for (const [clave, valor] of Object.entries(props)) {
        if (valor === null || valor === undefined || valor === false) continue;
        if (clave === "class") e.className = valor;
        else if (clave === "text") e.textContent = valor;
        else if (clave === "svg") e.innerHTML = valor; // solo iconos fijos de la app
        else if (clave.startsWith("on")) e.addEventListener(clave.slice(2), valor);
        else e.setAttribute(clave, valor === true ? "" : valor);
      }
    }
    anadir(e, hijos);
    return e;
  }
  // Añade hijos saltándose los vacíos
  function anadir(el, ...hijos) {
    for (const x of hijos.flat(Infinity)) {
      if (x === null || x === undefined || x === false) continue;
      el.append(x.nodeType ? x : document.createTextNode(String(x)));
    }
  }
  function poner(el, ...hijos) { el.replaceChildren(); anadir(el, hijos); }

  // Fechas con la hora LOCAL del móvil (no UTC)
  const dos = (n) => String(n).padStart(2, "0");
  const textoFecha = (d) => d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
  const hoy = () => textoFecha(new Date());
  const aFecha = (t) => { const [a, m, d] = t.split("-").map(Number); return new Date(a, m - 1, d, 12); };
  const sumarDias = (t, n) => { const d = aFecha(t); d.setDate(d.getDate() + n); return textoFecha(d); };
  const esFecha = (t) => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t);
  // Lunes de la semana de una fecha
  const lunesDe = (t) => { const d = aFecha(t); return sumarDias(t, -((d.getDay() + 6) % 7)); };
  const numeroSemana = (t) => Math.round((aFecha(lunesDe(t)) - new Date(2024, 0, 1, 12)) / (7 * 86400000));
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const DIAS_LARGO = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0]; // de lunes a domingo
  const CORTO = { 1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb", 0: "Dom" };
  const fechaBonita = (t) => { const d = aFecha(t); return DIAS_LARGO[d.getDay()] + ", " + d.getDate() + " de " + MESES[d.getMonth()]; };
  const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const kg = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
  const leerNumero = (v) => { const n = parseFloat(String(v).replace(",", ".")); return Number.isFinite(n) && n >= 0 ? n : null; };
  const reducido = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Ejercicios ----------
  const EJERCICIOS = window.GYM_EJERCICIOS || [];
  const EJ = new Map(EJERCICIOS.map((e) => [e.id, e]));
  const GRUPOS = {
    gluteo: "Glúteo", cuadriceps: "Cuádriceps", isquios: "Isquiotibiales", aductores: "Aductores",
    gemelos: "Gemelos", pecho: "Pecho", hombros: "Hombros", espalda: "Espalda",
    biceps: "Bíceps", triceps: "Tríceps", abdomen: "Abdomen"
  };

  // ---------- Tipos de día y plantillas ----------
  // Cada hueco: grupo(s), si es el ejercicio grande, y prioridad (1 = siempre sale).
  // Cuántos huecos salen depende del tiempo: 45 min → 5, 60 → 6, 90 → 8.
  const TIPOS = {
    "gluteo-pierna": {
      nombre: "Glúteo y pierna", clase: "t1",
      huecos: [["gluteo", 1, 1], ["gluteo", 0, 2], ["gluteo", 0, 7], ["cuadriceps", 1, 3], ["isquios", 1, 4], ["cuadriceps", 0, 5], ["isquios", 0, 6], [["gemelos", "aductores"], 0, 8]]
    },
    "gluteo-pecho-hombros": {
      nombre: "Glúteo, pecho y hombros", clase: "t2",
      huecos: [["gluteo", 1, 1], ["gluteo", 0, 2], ["gluteo", 0, 7], ["pecho", 1, 3], ["hombros", 1, 4], ["pecho", 0, 5], ["hombros", 0, 6], ["abdomen", 0, 8]]
    },
    "superior": {
      nombre: "Tren superior", clase: "t3",
      huecos: [["pecho", 1, 1], ["espalda", 1, 2], ["hombros", 1, 3], ["espalda", 0, 4], ["pecho", 0, 5], ["hombros", 0, 6], ["biceps", 0, 7], ["triceps", 0, 8]]
    },
    "espalda-brazos": {
      nombre: "Espalda y brazos", clase: "t4",
      huecos: [["espalda", 1, 1], ["espalda", 0, 2], ["espalda", 0, 5], ["biceps", 0, 3], ["triceps", 0, 4], ["biceps", 0, 6], ["triceps", 0, 7], ["abdomen", 0, 8]]
    },
    "completo": {
      nombre: "Cuerpo completo", clase: "t5",
      huecos: [["gluteo", 1, 1], ["cuadriceps", 1, 2], ["pecho", 1, 3], ["espalda", 1, 4], ["hombros", 0, 5], ["isquios", 0, 6], ["abdomen", 0, 7], ["biceps", 0, 8]]
    }
  };
  const CUANTOS = { 45: 5, 60: 6, 90: 8 };
  const nombreTipo = (t) => (TIPOS[t] ? TIPOS[t].nombre : "Entreno");

  // Series, repeticiones y descanso según nivel y tipo de ejercicio
  function objetivo(ej, grande, nivel) {
    const exp = nivel === "experiencia";
    if (ej.medida === "segundos") return { series: 3, reps: exp ? 45 : 30, medida: "segundos", descanso: 60 };
    if (grande) return exp ? { series: 4, reps: 8, descanso: 120 } : { series: 3, reps: 10, descanso: 90 };
    return exp ? { series: 3, reps: 12, descanso: 75 } : { series: 3, reps: 12, descanso: 60 };
  }
  const textoObjetivo = (o) => o.series + " × " + o.reps + (o.medida === "segundos" ? " s" : "");

  // ---------- Guardado ----------
  const CLAVE = "gym_progreso";
  const CLAVE_AVISO = "gym_aviso_icono";
  function progresoNuevo() {
    return { app: "gimnasio", version: 1, ajustes: null, entrenos: [], actual: null };
  }
  function ajustesValidos(a) {
    return a && typeof a === "object" && a.dias && typeof a.dias === "object" && [45, 60, 90].includes(a.minutos) && ["empezando", "experiencia"].includes(a.nivel);
  }
  function progresoValido(d) {
    if (!d || typeof d !== "object" || d.app !== "gimnasio" || d.version !== 1) return false;
    if (d.ajustes !== null && !ajustesValidos(d.ajustes)) return false;
    if (!Array.isArray(d.entrenos)) return false;
    return d.entrenos.every((e) => e && esFecha(e.fecha) && Array.isArray(e.ejercicios) &&
      e.ejercicios.every((x) => x && typeof x.id === "string" && Array.isArray(x.series)));
  }
  let sePuedeGuardar = true;
  function cargar() {
    try {
      const t = localStorage.getItem(CLAVE);
      if (t) {
        const d = JSON.parse(t);
        if (progresoValido(d)) return Object.assign(progresoNuevo(), d);
      }
    } catch (error) { sePuedeGuardar = false; }
    return progresoNuevo();
  }
  let P = cargar();
  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(P));
      sePuedeGuardar = true;
    } catch (error) {
      if (sePuedeGuardar) avisar("No se ha podido guardar. Revisa que no estés en modo privado.");
      sePuedeGuardar = false;
    }
  }
  const leerAviso = () => { try { return localStorage.getItem(CLAVE_AVISO); } catch (e) { return "1"; } };
  const ocultarAvisoIcono = () => { try { localStorage.setItem(CLAVE_AVISO, "1"); } catch (e) { /* nada */ } };
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* nada */ }

  // ---------- El plan de cada día ----------
  const tipoDelDia = (t) => (P.ajustes && P.ajustes.dias[aFecha(t).getDay()]) || null;
  // Si hay varios días del mismo tipo, cada uno lleva su ejercicio grande (siempre el mismo)
  function ocurrencia(t, tipo) {
    if (!P.ajustes) return 0;
    const dias = ORDEN_SEMANA.filter((d) => P.ajustes.dias[d] === tipo);
    const i = dias.indexOf(aFecha(t).getDay());
    return i < 0 ? 0 : i;
  }
  function candidatos(grupos, grande, nivel) {
    const lista = EJERCICIOS.filter((e) => grupos.includes(e.grupo));
    if (grande) {
      const g = lista.filter((e) => e.principal);
      if (g.length) return g;
    }
    let peq = lista.filter((e) => !e.principal);
    if (!peq.length) peq = lista;
    if (nivel === "empezando") {
      const faciles = peq.filter((e) => e.nivel === "Empezando");
      if (faciles.length >= 2) peq = faciles;
    }
    return peq;
  }
  // Reglas: primero el ejercicio grande, luego los pequeños del mismo músculo;
  // el glúteo siempre primero; los grandes se repiten cada semana y los pequeños van rotando.
  function planDelDia(tipo, t) {
    const aj = P.ajustes || { minutos: 60, nivel: "empezando" };
    const def = TIPOS[tipo];
    if (!def) return [];
    const n = CUANTOS[aj.minutos] || 6;
    const occ = ocurrencia(t, tipo);
    const semana = numeroSemana(t);
    const usados = new Set();
    const elegidos = [];
    def.huecos.forEach(([g, grande, prio], k) => {
      if (prio > n) return;
      const grupos = Array.isArray(g) ? g : [g];
      const lista = candidatos(grupos, grande, aj.nivel).filter((e) => !usados.has(e.id));
      if (!lista.length) return;
      const inicio = grande ? occ : semana + k + occ * 3;
      const ej = lista[((inicio % lista.length) + lista.length) % lista.length];
      usados.add(ej.id);
      elegidos.push({ id: ej.id, grande: Boolean(grande), orden: k });
    });
    // El glúteo va siempre delante
    elegidos.sort((a, b) => (EJ.get(a.id).grupo === "gluteo" ? 0 : 1) - (EJ.get(b.id).grupo === "gluteo" ? 0 : 1) || a.orden - b.orden);
    return elegidos.map((x) => {
      const o = objetivo(EJ.get(x.id), x.grande, aj.nivel);
      return { id: x.id, grande: x.grande, objetivo: { series: o.series, reps: o.reps, medida: o.medida }, descanso: o.descanso };
    });
  }

  // ---------- Historial ----------
  const entrenosDe = (t) => P.entrenos.filter((e) => e.fecha === t);
  // La última vez que hice un ejercicio (antes del entreno actual)
  function ultimaVez(id) {
    for (let i = P.entrenos.length - 1; i >= 0; i--) {
      const x = P.entrenos[i].ejercicios.find((e) => e.id === id && e.series.length);
      if (x) return Object.assign({ fecha: P.entrenos[i].fecha }, x);
    }
    return null;
  }
  function textoUltimaVez(u) {
    if (!u) return null;
    const ej = EJ.get(u.id);
    const s = u.series;
    const reps = s.map((x) => x.reps);
    const mismas = reps.every((r) => r === reps[0]);
    const unidad = ej && ej.medida === "segundos" ? " s" : "";
    let t = s.length + " × " + (mismas ? reps[0] : reps.join(", ")) + unidad;
    const pesos = s.map((x) => x.kg).filter((k) => k > 0);
    if (pesos.length) {
      const max = Math.max(...pesos);
      t += pesos.every((k) => k === max) && pesos.length === s.length ? " con " + kg(max) + " kg" : " · hasta " + kg(max) + " kg";
    }
    return "La última vez: " + t;
  }
  function subida(ej) {
    return ["Mancuernas", "Pesa rusa", "Pesa rusa o mancuerna"].includes(ej.material) ? 1 : 2.5;
  }
  // Si la última vez hice todas las series y repeticiones, toca subir un poco
  function sugerencia(id) {
    const u = ultimaVez(id);
    if (!u || !u.objetivo) return null;
    const ej = EJ.get(id);
    const completo = u.series.length >= u.objetivo.series && u.series.every((s) => s.reps >= u.objetivo.reps);
    const pesos = u.series.map((s) => s.kg).filter((k) => k > 0);
    const base = pesos.length ? Math.max(...pesos) : null;
    if (!completo) return { kg: base, texto: null };
    if (base === null || ej.sinPeso) return { kg: base, texto: ej.medida === "segundos" ? "Lo hiciste todo: prueba a aguantar 5 segundos más." : "Lo hiciste todo: prueba a hacer 1 o 2 repeticiones más." };
    const nuevo = base + subida(ej);
    return { kg: nuevo, texto: "Lo hiciste todo: prueba con " + kg(nuevo) + " kg." };
  }
  function mejorMarca(id, entrenos = P.entrenos) {
    let mejor = null;
    for (const e of entrenos) for (const x of e.ejercicios) {
      if (x.id !== id) continue;
      for (const s of x.series) {
        if (!(s.kg > 0)) continue;
        if (!mejor || s.kg > mejor.kg || (s.kg === mejor.kg && s.reps > mejor.reps)) mejor = { kg: s.kg, reps: s.reps, fecha: e.fecha };
      }
    }
    return mejor;
  }

  // Racha: semanas seguidas cumpliendo el plan (la semana en curso no la rompe)
  function entrenosPlaneadosPorSemana() {
    if (!P.ajustes) return 0;
    return ORDEN_SEMANA.filter((d) => P.ajustes.dias[d]).length;
  }
  function racha() {
    const meta = entrenosPlaneadosPorSemana();
    const lunes = lunesDe(hoy());
    const enSemana = (l) => new Set(P.entrenos.filter((e) => e.fecha >= l && e.fecha <= sumarDias(l, 6)).map((e) => e.fecha)).size;
    const estaSemana = enSemana(lunes);
    let semanas = 0;
    if (meta) {
      if (estaSemana >= meta) semanas++;
      let l = sumarDias(lunes, -7);
      while (enSemana(l) >= meta && semanas < 520) { semanas++; l = sumarDias(l, -7); }
    }
    return { semanas, estaSemana, meta };
  }

  // ---------- Avisos ----------
  let temporizadorAviso = null;
  function avisar(texto) {
    const a = $("#aviso");
    a.textContent = texto;
    a.classList.add("visible");
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => a.classList.remove("visible"), 3500);
  }
  function modal(titulo, ...contenido) {
    const fondo = h("div", { class: "fondo-modal", onclick: (ev) => { if (ev.target === fondo) fondo.remove(); } });
    anadir(fondo, h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": titulo },
      h("h2", { text: titulo }), contenido,
      h("button", { class: "boton primario ancho", type: "button", onclick: () => fondo.remove() }, "Entendido")));
    document.body.append(fondo);
  }

  // ---------- Iconos ----------
  const ICONO = {
    ajustes: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
    cerrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    atras: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    adelante: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    bien: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    cambiar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/></svg>',
    pausa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5v14M15.5 5v14"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>',
    lista: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>'
  };
  const icono = (n) => h("span", { class: "icono", "aria-hidden": "true", svg: ICONO[n] });

  // ---------- Navegación ----------
  let vistaActual = "hoy";
  function irA(vista) {
    vistaActual = vista;
    for (const b of document.querySelectorAll("#barra button")) {
      if (b.dataset.vista === vista) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    }
    for (const v of document.querySelectorAll(".vista")) v.hidden = v.id !== "vista-" + vista;
    pintarVista();
    window.scrollTo(0, 0);
  }
  function pintarVista() {
    ({ hoy: pintarHoy, calendario: pintarCalendario, ejercicios: pintarEjercicios, progreso: pintarProgreso })[vistaActual]();
  }

  // Pantalla superpuesta (ficha, entreno, ajustes…)
  const pilaPantallas = [];
  function abrirPantalla(pintar) {
    pilaPantallas.push(pintar);
    repintarPantalla();
  }
  function repintarPantalla() {
    const capa = $("#pantalla");
    const pintar = pilaPantallas[pilaPantallas.length - 1];
    if (!pintar) { capa.hidden = true; poner(capa); document.body.classList.remove("con-pantalla"); return; }
    poner(capa, pintar());
    capa.hidden = false;
    document.body.classList.add("con-pantalla");
    capa.scrollTop = 0;
  }
  function cerrarPantalla() {
    pararAnimaciones();
    pilaPantallas.pop();
    repintarPantalla();
    if (!pilaPantallas.length) pintarVista();
  }
  const cabeceraPantalla = (titulo, extra) => h("header", { class: "cabecera-pantalla" },
    h("button", { class: "boton-icono", type: "button", "aria-label": "Volver", onclick: cerrarPantalla }, icono("atras")),
    h("h1", { text: titulo }), extra || h("span", { class: "hueco" }));

  // ---------- HOY ----------
  function pintarHoy() {
    const v = $("#vista-hoy");
    const t = hoy();
    const tipo = tipoDelDia(t);
    const hechos = entrenosDe(t);
    const r = racha();
    let principal;
    if (P.actual) {
      const hechasSeries = P.actual.ejercicios.reduce((n, e) => n + e.series.filter((s) => s.hecho).length, 0);
      principal = h("section", { class: "tarjeta principal" },
        h("p", { class: "sobretitulo", text: "Entreno a medias" }),
        h("h2", { class: "titulo-dia", text: nombreTipo(P.actual.tipo) }),
        h("p", { class: "detalle", text: hechasSeries + " series hechas. Sigue donde lo dejaste." }),
        h("button", { class: "boton primario grande ancho", type: "button", onclick: abrirEntreno }, "Seguir con el entreno"));
    } else if (hechos.length) {
      const e = hechos[hechos.length - 1];
      principal = h("section", { class: "tarjeta principal hecho" },
        h("p", { class: "sobretitulo", text: "Hoy" }),
        h("h2", { class: "titulo-dia", text: "Entreno hecho" }),
        h("p", { class: "detalle", text: nombreTipo(e.tipo) + " · " + e.ejercicios.length + " ejercicios · " + duracion(e) }),
        h("button", { class: "boton secundario ancho", type: "button", onclick: () => abrirDetalleEntreno(e) }, "Ver el entreno"),
        h("button", { class: "boton texto ancho", type: "button", onclick: () => elegirTipoYEmpezar() }, "Entrenar otra vez"));
    } else if (tipo) {
      const plan = planDelDia(tipo, t);
      principal = h("section", { class: "tarjeta principal" },
        h("p", { class: "sobretitulo", text: "Hoy toca" }),
        h("h2", { class: "titulo-dia " + TIPOS[tipo].clase, text: nombreTipo(tipo) }),
        h("p", { class: "detalle", text: plan.length + " ejercicios · unos " + P.ajustes.minutos + " minutos" }),
        h("button", { class: "boton primario grande ancho", type: "button", onclick: () => empezarEntreno(tipo) }, "Empezar el entreno de hoy"),
        h("ol", { class: "lista-plan" }, plan.map((p) => filaPlan(p))));
    } else {
      principal = h("section", { class: "tarjeta principal dia-libre" },
        h("p", { class: "sobretitulo", text: "Hoy toca" }),
        h("h2", { class: "titulo-dia", text: "Descanso" }),
        h("p", { class: "detalle", text: "El músculo crece mientras descansas. Si te apetece moverte, puedes entrenar igualmente." }),
        h("button", { class: "boton secundario grande ancho", type: "button", onclick: () => elegirTipoYEmpezar() }, "Entrenar igualmente"),
        proximoEntreno());
    }
    poner(v,
      h("header", { class: "cabecera" },
        h("div", {},
          h("p", { class: "fecha", text: mayus(fechaBonita(t)) }),
          h("h1", { text: "Hoy" })),
        h("button", { class: "boton-icono", type: "button", "aria-label": "Ajustes", onclick: () => abrirAjustes(false) }, icono("ajustes"))),
      avisoIcono(),
      principal,
      r.meta ? h("section", { class: "cifras" },
        cifra(String(r.estaSemana) + "/" + r.meta, "entrenos esta semana"),
        cifra(String(r.semanas), r.semanas === 1 ? "semana cumpliendo el plan" : "semanas cumpliendo el plan")) : null);
  }
  function cifra(valor, etiqueta) {
    return h("div", { class: "cifra" }, h("span", { class: "cifra-valor", text: valor }), h("span", { class: "cifra-etiqueta", text: etiqueta }));
  }
  function filaPlan(p) {
    const ej = EJ.get(p.id);
    return h("li", {},
      h("button", { class: "fila-ejercicio", type: "button", onclick: () => abrirFicha(ej) },
        h("img", { class: "miniatura", src: ej.imagenes[0], alt: "", loading: "lazy", width: "64", height: "43" }),
        h("span", { class: "fila-textos" },
          h("span", { class: "fila-nombre", text: ej.nombre }),
          h("span", { class: "fila-detalle", text: GRUPOS[ej.grupo] + " · " + textoObjetivo(p.objetivo) })),
        h("span", { class: "flecha", "aria-hidden": "true", text: "›" })));
  }
  function proximoEntreno() {
    if (!P.ajustes) return null;
    for (let i = 1; i <= 7; i++) {
      const t = sumarDias(hoy(), i);
      const tipo = tipoDelDia(t);
      if (tipo) return h("p", { class: "nota", text: "Próximo entreno: " + fechaBonita(t) + " · " + nombreTipo(tipo) + "." });
    }
    return null;
  }
  function esIcono() {
    return window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  }
  function avisoIcono() {
    if (esIcono() || leerAviso()) return null;
    const caja = h("section", { class: "tarjeta aviso-icono" },
      h("p", {}, h("strong", { text: "Úsala siempre desde el icono. " }), "Safari y el icono de la pantalla de inicio guardan tus datos por separado."),
      h("div", { class: "fila-botones" },
        h("button", { class: "boton secundario", type: "button", onclick: instruccionesIcono }, "Cómo se hace"),
        h("button", { class: "boton texto", type: "button", onclick: () => { ocultarAvisoIcono(); caja.remove(); } }, "Ocultar")));
    return caja;
  }
  function instruccionesIcono() {
    modal("Añadir a la pantalla de inicio",
      h("ol", { class: "pasos" },
        h("li", { text: "Abre esta página en Safari." }),
        h("li", { text: "Pulsa el botón Compartir (el cuadrado con la flecha hacia arriba)." }),
        h("li", { text: "Elige «Añadir a pantalla de inicio» y pulsa «Añadir»." }),
        h("li", { text: "A partir de ahora, abre la app siempre desde ese icono." })));
  }

  // Entrenar un día que no toca: elegir qué
  function elegirTipoYEmpezar() {
    const fondo = h("div", { class: "fondo-modal", onclick: (ev) => { if (ev.target === fondo) fondo.remove(); } });
    anadir(fondo, h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": "¿Qué entrenas hoy?" },
      h("h2", { text: "¿Qué entrenas hoy?" }),
      h("div", { class: "opciones-tipo" }, Object.entries(TIPOS).map(([k, x]) =>
        h("button", { class: "boton secundario ancho tipo " + x.clase, type: "button", onclick: () => { fondo.remove(); empezarEntreno(k); } }, x.nombre))),
      h("button", { class: "boton texto ancho", type: "button", onclick: () => fondo.remove() }, "Cancelar")));
    document.body.append(fondo);
  }

  // ---------- ENTRENO ----------
  function empezarEntreno(tipo) {
    const t = hoy();
    P.actual = {
      fecha: t, tipo, inicio: Date.now(), i: 0, descansoFin: null,
      ejercicios: planDelDia(tipo, t).map((p) => nuevoEjercicioEnCurso(p))
    };
    guardar();
    abrirEntreno();
  }
  function nuevoEjercicioEnCurso(p) {
    const sug = sugerencia(p.id);
    const ej = EJ.get(p.id);
    const peso = sug && sug.kg !== null && !ej.sinPeso ? kg(sug.kg) : "";
    return {
      id: p.id, grande: p.grande, objetivo: p.objetivo, descanso: p.descanso,
      series: Array.from({ length: p.objetivo.series }, () => ({ kg: peso, reps: String(p.objetivo.reps), hecho: false }))
    };
  }
  function abrirEntreno() {
    pilaPantallas.length = 0;
    abrirPantalla(pintarEntreno);
    pedirPantallaEncendida();
    vigilarDescanso();
  }

  // Mantener la pantalla encendida mientras entrenas (si el móvil lo permite)
  let bloqueoPantalla = null;
  async function pedirPantallaEncendida() {
    try { if ("wakeLock" in navigator && !bloqueoPantalla) bloqueoPantalla = await navigator.wakeLock.request("screen"); } catch (e) { bloqueoPantalla = null; }
  }
  function soltarPantalla() {
    try { if (bloqueoPantalla) bloqueoPantalla.release(); } catch (e) { /* nada */ }
    bloqueoPantalla = null;
  }

  function pintarEntreno() {
    const A = P.actual;
    if (!A) return h("div");
    const x = A.ejercicios[A.i];
    const ej = EJ.get(x.id);
    const u = ultimaVez(x.id);
    const sug = sugerencia(x.id);
    const total = A.ejercicios.length;
    return h("div", { class: "pagina entreno" },
      h("header", { class: "cabecera-pantalla" },
        h("button", { class: "boton-icono", type: "button", "aria-label": "Salir (el entreno queda guardado)", onclick: salirEntreno }, icono("cerrar")),
        h("div", { class: "progreso-entreno" },
          h("p", { class: "sobretitulo", text: nombreTipo(A.tipo) }),
          h("div", { class: "puntos", "aria-label": "Ejercicio " + (A.i + 1) + " de " + total },
            A.ejercicios.map((e, k) => h("span", { class: "punto" + (k === A.i ? " actual" : "") + (e.series.length && e.series.every((s) => s.hecho) ? " hecho" : "") })))),
        h("button", { class: "boton-icono", type: "button", "aria-label": "Ver todos los ejercicios", onclick: verListaEntreno }, icono("lista"))),
      h("p", { class: "contador", text: "Ejercicio " + (A.i + 1) + " de " + total + " · " + GRUPOS[ej.grupo] }),
      h("h2", { class: "nombre-ejercicio", text: ej.nombre }),
      h("p", { class: "nombre-en", text: ej.en }),
      visorFotos(ej, true),
      h("div", { class: "fila-botones" },
        h("button", { class: "boton secundario", type: "button", onclick: () => abrirFicha(ej) }, "Cómo se hace"),
        h("button", { class: "boton secundario", type: "button", onclick: cambiarEjercicio }, icono("cambiar"), "Cambiar este ejercicio")),
      h("section", { class: "tarjeta objetivo" },
        h("p", { class: "objetivo-texto" }, h("strong", { text: textoObjetivo(x.objetivo) }), " · descanso " + textoTiempo(x.descanso)),
        u ? h("p", { class: "ultima-vez", text: textoUltimaVez(u) }) : h("p", { class: "ultima-vez suave", text: "Primera vez con este ejercicio: elige un peso cómodo." }),
        sug && sug.texto ? h("p", { class: "sugerencia", text: "⬆ " + sug.texto }) : null),
      h("div", { class: "series" },
        h("div", { class: "series-cabecera", "aria-hidden": "true" },
          h("span", { text: "Serie" }), h("span", { text: "Kg" }), h("span", { text: x.objetivo.medida === "segundos" ? "Segundos" : "Reps" }), h("span", { text: "Hecha" })),
        x.series.map((s, k) => filaSerie(x, s, k)),
        h("button", { class: "boton texto", type: "button", onclick: () => { const ult = x.series[x.series.length - 1] || { kg: "", reps: String(x.objetivo.reps) }; x.series.push({ kg: ult.kg, reps: ult.reps, hecho: false }); guardar(); repintarPantalla(); } }, "+ Añadir una serie")),
      h("div", { class: "pie-entreno" },
        A.i > 0 ? h("button", { class: "boton secundario", type: "button", onclick: () => moverA(A.i - 1) }, icono("atras"), "Anterior") : h("span"),
        A.i < total - 1
          ? h("button", { class: "boton primario", type: "button", onclick: () => moverA(A.i + 1) }, "Siguiente", icono("adelante"))
          : h("button", { class: "boton primario", type: "button", onclick: terminarEntreno }, "Terminar entreno")),
      h("div", { id: "descanso", class: "descanso", hidden: true, role: "timer", "aria-live": "off" }));
  }
  function filaSerie(x, s, k) {
    const unidad = x.objetivo.medida === "segundos" ? "segundos" : "repeticiones";
    const campoKg = h("input", { class: "campo", type: "text", inputmode: "decimal", autocomplete: "off", "aria-label": "Kilos de la serie " + (k + 1), value: s.kg, placeholder: "0" });
    const campoReps = h("input", { class: "campo", type: "text", inputmode: "numeric", autocomplete: "off", "aria-label": mayus(unidad) + " de la serie " + (k + 1), value: s.reps, placeholder: String(x.objetivo.reps) });
    campoKg.addEventListener("input", () => { s.kg = campoKg.value; guardar(); });
    campoReps.addEventListener("input", () => { s.reps = campoReps.value; guardar(); });
    return h("div", { class: "serie" + (s.hecho ? " hecha" : "") },
      h("span", { class: "serie-num", text: String(k + 1) }),
      campoKg, campoReps,
      h("button", { class: "marcar", type: "button", "aria-pressed": s.hecho ? "true" : "false", "aria-label": (s.hecho ? "Desmarcar" : "Marcar") + " la serie " + (k + 1), onclick: () => marcarSerie(x, k) }, icono("bien")));
  }
  function marcarSerie(x, k) {
    const s = x.series[k];
    if (!s.hecho) {
      const reps = leerNumero(s.reps);
      if (!reps) { avisar("Escribe cuántas " + (x.objetivo.medida === "segundos" ? "segundos" : "repeticiones") + " has hecho."); return; }
      s.hecho = true;
      // La siguiente serie, con los mismos números si aún está vacía
      const sig = x.series[k + 1];
      if (sig && !sig.hecho && !sig.kg) sig.kg = s.kg;
      prepararSonido();
      empezarDescanso(x.descanso);
    } else {
      s.hecho = false;
    }
    guardar();
    repintarPantalla();
    vigilarDescanso();
  }
  function moverA(i) {
    P.actual.i = i;
    guardar();
    repintarPantalla();
    vigilarDescanso();
  }
  // Otro ejercicio del mismo músculo que no esté ya en el entreno
  function cambiarEjercicio() {
    const A = P.actual;
    const x = A.ejercicios[A.i];
    const actual = EJ.get(x.id);
    const enUso = new Set(A.ejercicios.map((e) => e.id));
    const mismos = EJERCICIOS.filter((e) => e.grupo === actual.grupo);
    const desde = mismos.indexOf(actual);
    let otro = null;
    for (let k = 1; k < mismos.length; k++) {
      const c = mismos[(desde + k) % mismos.length];
      if (!enUso.has(c.id)) { otro = c; break; }
    }
    if (!otro) { avisar("No hay otro ejercicio de " + GRUPOS[actual.grupo].toLowerCase() + " libre."); return; }
    const o = objetivo(otro, x.grande && otro.principal, (P.ajustes || {}).nivel);
    A.ejercicios[A.i] = nuevoEjercicioEnCurso({ id: otro.id, grande: x.grande, objetivo: { series: o.series, reps: o.reps, medida: o.medida }, descanso: o.descanso });
    guardar();
    repintarPantalla();
    avisar("Cambiado por: " + otro.nombre);
  }
  function verListaEntreno() {
    const A = P.actual;
    abrirPantalla(() => h("div", { class: "pagina" },
      cabeceraPantalla("Ejercicios de hoy"),
      h("ol", { class: "lista-plan grande" }, A.ejercicios.map((x, k) => {
        const ej = EJ.get(x.id);
        const hechas = x.series.filter((s) => s.hecho).length;
        return h("li", {}, h("button", { class: "fila-ejercicio" + (k === A.i ? " actual" : ""), type: "button", onclick: () => { A.i = k; guardar(); cerrarPantalla(); vigilarDescanso(); } },
          h("img", { class: "miniatura", src: ej.imagenes[0], alt: "", width: "64", height: "43" }),
          h("span", { class: "fila-textos" },
            h("span", { class: "fila-nombre", text: (k + 1) + ". " + ej.nombre }),
            h("span", { class: "fila-detalle", text: hechas + " de " + x.series.length + " series hechas" })),
          h("span", { class: "flecha", "aria-hidden": "true", text: "›" })));
      })),
      h("button", { class: "boton texto ancho peligro", type: "button", onclick: descartarEntreno }, "Descartar este entreno")));
  }
  function salirEntreno() {
    soltarPantalla();
    pilaPantallas.length = 0;
    repintarPantalla();
    pintarVista();
    avisar("El entreno queda guardado. Puedes seguir desde Hoy.");
  }
  function descartarEntreno() {
    if (confirm("¿Descartar este entreno? Se borra lo que has marcado hoy.")) borrarEntrenoActual();
  }
  function borrarEntrenoActual() {
    P.actual = null;
    guardar();
    soltarPantalla();
    pilaPantallas.length = 0;
    repintarPantalla();
    pintarVista();
  }
  function terminarEntreno() {
    const A = P.actual;
    const hechos = A.ejercicios
      .map((x) => ({ id: x.id, objetivo: x.objetivo, series: x.series.filter((s) => s.hecho).map((s) => ({ kg: leerNumero(s.kg) || 0, reps: leerNumero(s.reps) || 0 })) }))
      .filter((x) => x.series.length);
    if (!hechos.length) {
      if (confirm("No has marcado ninguna serie. ¿Salir sin guardar el entreno?")) borrarEntrenoActual();
      return;
    }
    const pendientes = A.ejercicios.reduce((n, x) => n + x.series.filter((s) => !s.hecho).length, 0);
    if (pendientes && !confirm("Te quedan " + pendientes + " series sin marcar. ¿Terminar igualmente?")) return;
    const antes = P.entrenos.slice();
    const entreno = { fecha: A.fecha, tipo: A.tipo, inicio: A.inicio, fin: Date.now(), ejercicios: hechos };
    P.entrenos.push(entreno);
    P.actual = null;
    guardar();
    soltarPantalla();
    pilaPantallas.length = 0;
    abrirPantalla(() => pintarResumen(entreno, antes));
  }
  function pintarResumen(e, antes) {
    const series = e.ejercicios.reduce((n, x) => n + x.series.length, 0);
    const volumen = e.ejercicios.reduce((n, x) => n + x.series.reduce((m, s) => m + s.kg * s.reps, 0), 0);
    const records = e.ejercicios.filter((x) => {
      const ahora = mejorMarca(x.id, [e]);
      const previa = mejorMarca(x.id, antes);
      return ahora && previa && ahora.kg > previa.kg;
    });
    return h("div", { class: "pagina resumen" + (reducido() ? "" : " entrar") },
      h("div", { class: "resumen-cabeza" },
        h("p", { class: "emoji", "aria-hidden": "true", text: "💪" }),
        h("h1", { text: "¡Entreno hecho!" }),
        h("p", { class: "detalle", text: nombreTipo(e.tipo) + " · " + mayus(fechaBonita(e.fecha)) })),
      h("section", { class: "cifras tres" },
        cifra(duracion(e), "duración"),
        cifra(String(series), "series"),
        cifra(kg(Math.round(volumen)), "kg movidos")),
      records.length ? h("section", { class: "tarjeta records" },
        h("p", { class: "sobretitulo", text: "Récords nuevos" }),
        h("ul", {}, records.map((x) => { const m = mejorMarca(x.id, [e]); return h("li", { text: EJ.get(x.id).nombre + ": " + kg(m.kg) + " kg × " + m.reps }); }))) : null,
      h("section", { class: "tarjeta" },
        h("p", { class: "sobretitulo", text: "Lo que has hecho" }),
        listaEntreno(e)),
      h("button", { class: "boton primario grande ancho", type: "button", onclick: () => { pilaPantallas.length = 0; repintarPantalla(); irA("hoy"); } }, "Terminar"));
  }
  function listaEntreno(e) {
    return h("ul", { class: "lista-hecho" }, e.ejercicios.map((x) => {
      const ej = EJ.get(x.id);
      const unidad = ej && ej.medida === "segundos" ? " s" : "";
      return h("li", {},
        h("span", { class: "fila-nombre", text: ej ? ej.nombre : x.id }),
        h("span", { class: "fila-detalle", text: x.series.map((s) => (s.kg > 0 ? kg(s.kg) + " kg × " : "") + s.reps + unidad).join(" · ") }));
    }));
  }
  function duracion(e) {
    if (!e.inicio || !e.fin) return "—";
    const min = Math.max(1, Math.round((e.fin - e.inicio) / 60000));
    return min >= 60 ? Math.floor(min / 60) + " h " + dos(min % 60) + " min" : min + " min";
  }
  const textoTiempo = (s) => (s >= 60 ? Math.floor(s / 60) + ":" + dos(s % 60) + " min" : s + " s");

  // ---------- Descanso ----------
  // El tiempo se calcula con la hora de fin, así sigue bien aunque bloquees la pantalla
  let relojDescanso = null;
  let avisado = true;
  function empezarDescanso(segundos) {
    P.actual.descansoFin = Date.now() + segundos * 1000;
    avisado = false;
  }
  function vigilarDescanso() {
    clearInterval(relojDescanso);
    pintarDescanso();
    relojDescanso = setInterval(pintarDescanso, 250);
  }
  function pintarDescanso() {
    const caja = $("#descanso");
    if (!P.actual || !caja) { clearInterval(relojDescanso); return; }
    const fin = P.actual.descansoFin;
    if (!fin) { caja.hidden = true; return; }
    const queda = Math.ceil((fin - Date.now()) / 1000);
    if (queda <= 0) {
      if (!avisado) { avisado = true; finDescanso(); }
      if (Date.now() - fin > 6000) { P.actual.descansoFin = null; guardar(); caja.hidden = true; return; }
      caja.hidden = false;
      caja.classList.add("listo");
      poner(caja, h("span", { class: "descanso-texto", text: "¡A por la siguiente serie!" }),
        h("button", { class: "boton texto", type: "button", onclick: () => { P.actual.descansoFin = null; guardar(); caja.hidden = true; } }, "Vale"));
      return;
    }
    caja.hidden = false;
    caja.classList.remove("listo");
    const txt = Math.floor(queda / 60) + ":" + dos(queda % 60);
    const marca = caja.querySelector(".descanso-reloj");
    if (marca) { marca.textContent = txt; return; }
    poner(caja,
      h("span", { class: "descanso-texto" }, "Descanso ", h("strong", { class: "descanso-reloj", text: txt })),
      h("button", { class: "boton texto", type: "button", onclick: () => { P.actual.descansoFin += 15000; guardar(); } }, "+15 s"),
      h("button", { class: "boton texto", type: "button", onclick: () => { P.actual.descansoFin = null; guardar(); pintarDescanso(); } }, "Saltar"));
  }
  // Vibración (Android) y sonido (si el móvil lo permite)
  let audio = null;
  function prepararSonido() {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      if (!audio) audio = new C();
      if (audio.state === "suspended") audio.resume();
    } catch (e) { audio = null; }
  }
  function finDescanso() {
    try { if (navigator.vibrate) navigator.vibrate([300, 120, 300]); } catch (e) { /* nada */ }
    try {
      if (!audio) return;
      const t0 = audio.currentTime;
      [0, 0.25, 0.5].forEach((d, k) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = "sine"; o.frequency.value = k === 2 ? 1046 : 784;
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.35, t0 + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2);
        o.connect(g).connect(audio.destination);
        o.start(t0 + d); o.stop(t0 + d + 0.22);
      });
    } catch (e) { /* sin sonido */ }
  }

  // ---------- Fotos que se alternan ----------
  const animaciones = new Set();
  function pararAnimaciones() { for (const a of animaciones) clearInterval(a); animaciones.clear(); }
  function visorFotos(ej, pequeno) {
    const fotos = ej.imagenes.map((src, k) => h("img", { src, alt: k === 0 ? "Posición inicial de " + ej.nombre : "Posición final de " + ej.nombre, class: "foto" + (k === 0 ? " visible" : ""), width: "640", height: "427", decoding: "async" }));
    const caja = h("div", { class: "visor" + (pequeno ? " pequeno" : "") }, fotos);
    if (fotos.length < 2) return caja;
    let i = 0;
    let reloj = null;
    const etiqueta = h("span", { class: "visor-etiqueta", text: "Inicio" });
    const boton = h("button", { class: "visor-boton", type: "button" });
    const mostrar = (n) => { i = n; fotos.forEach((f, k) => f.classList.toggle("visible", k === i)); etiqueta.textContent = i === 0 ? "Inicio" : "Final"; };
    const pintarBoton = () => { poner(boton, icono(reloj ? "pausa" : "play")); boton.setAttribute("aria-label", reloj ? "Parar la animación" : "Mover la animación"); };
    const arrancar = () => { reloj = setInterval(() => mostrar((i + 1) % fotos.length), 1600); animaciones.add(reloj); pintarBoton(); };
    const parar = () => { clearInterval(reloj); animaciones.delete(reloj); reloj = null; pintarBoton(); };
    boton.addEventListener("click", (ev) => { ev.stopPropagation(); if (reloj) parar(); else arrancar(); });
    // Tocar la foto la cambia a mano
    caja.addEventListener("click", (ev) => { if (ev.target !== boton && !boton.contains(ev.target)) { if (reloj) parar(); mostrar((i + 1) % fotos.length); } });
    anadir(caja, etiqueta, boton);
    if (reducido()) pintarBoton(); else arrancar();
    return caja;
  }

  // ---------- FICHA ----------
  function abrirFicha(ej) {
    abrirPantalla(() => h("div", { class: "pagina ficha" },
      cabeceraPantalla("Cómo se hace"),
      h("h2", { class: "nombre-ejercicio", text: ej.nombre }),
      h("p", { class: "nombre-en", text: ej.en }),
      visorFotos(ej, false),
      h("ul", { class: "etiquetas" },
        h("li", { class: "etiqueta fuerte", text: ej.musculo }),
        h("li", { class: "etiqueta", text: ej.material }),
        h("li", { class: "etiqueta", text: ej.nivel })),
      h("section", { class: "tarjeta" },
        h("h3", { text: "Paso a paso" }),
        h("ol", { class: "pasos" }, ej.pasos.map((p) => h("li", { text: p })))),
      ej.errores.length ? h("section", { class: "tarjeta errores" },
        h("h3", { text: "Errores a evitar" }),
        h("ul", { class: "pasos" }, ej.errores.map((p) => h("li", { text: p })))) : null,
      h("p", { class: "nota fuente", text: "Fotos e instrucciones: Free Exercise DB (dominio público)." })));
  }

  // ---------- AJUSTES (y primera vez) ----------
  function ajustesPorDefecto() {
    return { dias: { 1: "gluteo-pierna", 3: "gluteo-pierna", 5: "gluteo-pecho-hombros" }, minutos: 60, nivel: "empezando" };
  }
  function abrirAjustes(primeraVez) {
    const borrador = JSON.parse(JSON.stringify(P.ajustes || ajustesPorDefecto()));
    const tipoNuevo = () => {
      const usados = Object.values(borrador.dias);
      if (usados.filter((t) => t === "gluteo-pierna").length < 2) return "gluteo-pierna";
      if (!usados.includes("gluteo-pecho-hombros")) return "gluteo-pecho-hombros";
      return "superior";
    };
    const pintar = () => h("div", { class: "pagina ajustes" },
      primeraVez
        ? h("header", { class: "bienvenida" },
          h("p", { class: "emoji", "aria-hidden": "true", text: "🏋️" }),
          h("h1", { text: "Tu plan de gimnasio" }),
          h("p", { class: "detalle", text: "Cuatro preguntas rápidas. Puedes cambiarlas cuando quieras en Ajustes." }))
        : cabeceraPantalla("Ajustes"),
      h("section", { class: "tarjeta" },
        h("h2", { text: "¿Qué días entrenas?" }),
        h("div", { class: "semana-botones", role: "group", "aria-label": "Días de entreno" }, ORDEN_SEMANA.map((d) =>
          h("button", { class: "dia-boton" + (borrador.dias[d] ? " activo" : ""), type: "button", "aria-pressed": borrador.dias[d] ? "true" : "false", "aria-label": mayus(DIAS_LARGO[d]), onclick: () => {
            if (borrador.dias[d]) delete borrador.dias[d]; else borrador.dias[d] = tipoNuevo();
            repintarPantalla();
          } }, CORTO[d])))),
      h("section", { class: "tarjeta" },
        h("h2", { text: "¿Qué toca cada día?" }),
        Object.keys(borrador.dias).length
          ? h("div", { class: "lista-dias" }, ORDEN_SEMANA.filter((d) => borrador.dias[d]).map((d) => {
            const sel = h("select", { class: "campo selector", "aria-label": "Qué toca el " + DIAS_LARGO[d] },
              Object.entries(TIPOS).map(([k, x]) => h("option", { value: k, selected: borrador.dias[d] === k }, x.nombre)),
              h("option", { value: "descanso" }, "Descanso"));
            sel.addEventListener("change", () => { if (sel.value === "descanso") delete borrador.dias[d]; else borrador.dias[d] = sel.value; repintarPantalla(); });
            return h("label", { class: "fila-dia" }, h("span", { class: "fila-dia-nombre", text: mayus(DIAS_LARGO[d]) }), sel);
          }))
          : h("p", { class: "nota", text: "Elige arriba al menos un día." }),
        h("p", { class: "nota", text: "Recomendado: glúteo y pierna 3 días a la semana, y uno de ellos con pecho y hombros." })),
      h("section", { class: "tarjeta" },
        h("h2", { text: "¿Cuánto tiempo tienes por sesión?" }),
        h("div", { class: "segmentos", role: "group", "aria-label": "Tiempo por sesión" }, [45, 60, 90].map((m) =>
          h("button", { class: "segmento" + (borrador.minutos === m ? " activo" : ""), type: "button", "aria-pressed": borrador.minutos === m ? "true" : "false", onclick: () => { borrador.minutos = m; repintarPantalla(); } }, m + " min")))),
      h("section", { class: "tarjeta" },
        h("h2", { text: "¿Cuál es tu nivel?" }),
        h("div", { class: "segmentos", role: "group", "aria-label": "Nivel" }, [["empezando", "Empezando"], ["experiencia", "Con experiencia"]].map(([k, t]) =>
          h("button", { class: "segmento" + (borrador.nivel === k ? " activo" : ""), type: "button", "aria-pressed": borrador.nivel === k ? "true" : "false", onclick: () => { borrador.nivel = k; repintarPantalla(); } }, t)))),
      h("button", { class: "boton primario grande ancho", type: "button", onclick: () => {
        if (!Object.keys(borrador.dias).length) { avisar("Elige al menos un día de entreno."); return; }
        P.ajustes = borrador;
        guardar();
        pilaPantallas.length = 0;
        repintarPantalla();
        irA("hoy");
        if (!primeraVez) avisar("Ajustes guardados.");
      } }, primeraVez ? "Empezar" : "Guardar"));
    if (primeraVez) { pilaPantallas.length = 0; }
    abrirPantalla(pintar);
  }

  // ---------- CALENDARIO ----------
  let mesVisto = null; // "2026-12"
  let diaElegido = null;
  function pintarCalendario() {
    const v = $("#vista-calendario");
    const t = hoy();
    if (!mesVisto) mesVisto = t.slice(0, 7);
    if (!diaElegido) diaElegido = t;
    const [a, m] = mesVisto.split("-").map(Number);
    const primero = new Date(a, m - 1, 1, 12);
    const diasMes = new Date(a, m, 0).getDate();
    const hueco = (primero.getDay() + 6) % 7;
    const celdas = [];
    for (let k = 0; k < hueco; k++) celdas.push(h("span", { class: "celda vacia", "aria-hidden": "true" }));
    for (let d = 1; d <= diasMes; d++) {
      const f = mesVisto + "-" + dos(d);
      const hechos = entrenosDe(f);
      const plan = f >= t ? tipoDelDia(f) : null;
      const tipo = hechos.length ? hechos[0].tipo : plan;
      const clase = ["celda", hechos.length ? "entrenado" : plan ? "planeado" : "", tipo && TIPOS[tipo] ? TIPOS[tipo].clase : "", f === t ? "hoy" : "", f === diaElegido ? "elegido" : ""].filter(Boolean).join(" ");
      const etiqueta = d + " de " + MESES[m - 1] + (hechos.length ? ", entrenado: " + nombreTipo(hechos[0].tipo) : plan ? ", planeado: " + nombreTipo(plan) : "");
      celdas.push(h("button", { class: clase, type: "button", "aria-label": etiqueta, "aria-pressed": f === diaElegido ? "true" : "false", onclick: () => { diaElegido = f; pintarCalendario(); } },
        h("span", { class: "celda-num", text: String(d) }), h("span", { class: "marca", "aria-hidden": "true" })));
    }
    const r = racha();
    poner(v,
      h("header", { class: "cabecera" }, h("h1", { text: "Calendario" })),
      r.meta ? h("section", { class: "tarjeta racha" },
        h("p", { class: "racha-num" }, h("strong", { text: String(r.semanas) }), r.semanas === 1 ? " semana cumpliendo tu plan" : " semanas cumpliendo tu plan"),
        h("p", { class: "nota", text: "Esta semana: " + r.estaSemana + " de " + r.meta + " entrenos." + (r.estaSemana >= r.meta ? " Semana cumplida." : "") })) : null,
      h("section", { class: "tarjeta mes" },
        h("div", { class: "mes-cabecera" },
          h("button", { class: "boton-icono", type: "button", "aria-label": "Mes anterior", onclick: () => cambiarMes(-1) }, icono("atras")),
          h("h2", { class: "mes-titulo", text: mayus(MESES[m - 1]) + " " + a }),
          h("button", { class: "boton-icono", type: "button", "aria-label": "Mes siguiente", onclick: () => cambiarMes(1) }, icono("adelante"))),
        h("div", { class: "semana-cab", "aria-hidden": "true" }, ["L", "M", "X", "J", "V", "S", "D"].map((x) => h("span", { text: x }))),
        h("div", { class: "rejilla" }, celdas),
        h("ul", { class: "leyenda" },
          h("li", {}, h("span", { class: "muestra entrenado" }), "Entrenado"),
          h("li", {}, h("span", { class: "muestra planeado" }), "Planeado"))),
      detalleDia(diaElegido));
  }
  function cambiarMes(n) {
    let [a, m] = mesVisto.split("-").map(Number);
    m += n;
    if (m < 1) { m = 12; a--; }
    if (m > 12) { m = 1; a++; }
    mesVisto = a + "-" + dos(m);
    pintarCalendario();
  }
  function detalleDia(f) {
    const hechos = entrenosDe(f);
    const plan = tipoDelDia(f);
    const caja = h("section", { class: "tarjeta detalle-dia" }, h("h2", { text: mayus(fechaBonita(f)) }));
    if (hechos.length) {
      for (const e of hechos) anadir(caja,
        h("p", { class: "sobretitulo " + (TIPOS[e.tipo] ? TIPOS[e.tipo].clase : ""), text: nombreTipo(e.tipo) + " · " + duracion(e) }),
        listaEntreno(e));
    } else if (f >= hoy() && plan) {
      anadir(caja, h("p", { text: "Planeado: " + nombreTipo(plan) + "." }),
        h("ol", { class: "lista-plan" }, planDelDia(plan, f).map((p) => filaPlan(p))));
    } else if (f === hoy() && P.actual) {
      anadir(caja, h("p", { text: "Entreno en marcha." }));
    } else {
      anadir(caja, h("p", { class: "nota", text: f < hoy() ? "Sin entreno este día." : "Día de descanso." }));
    }
    return caja;
  }
  function abrirDetalleEntreno(e) {
    abrirPantalla(() => h("div", { class: "pagina" },
      cabeceraPantalla(nombreTipo(e.tipo)),
      h("p", { class: "detalle", text: mayus(fechaBonita(e.fecha)) + " · " + duracion(e) }),
      h("section", { class: "tarjeta" }, listaEntreno(e))));
  }

  // ---------- EJERCICIOS ----------
  const filtro = { texto: "", grupo: "", material: "" };
  const sinAcentos = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function pintarEjercicios() {
    const v = $("#vista-ejercicios");
    const buscador = h("input", { class: "campo buscador", type: "search", placeholder: "Buscar (hip thrust, prensa, polea…)", "aria-label": "Buscar ejercicio", value: filtro.texto, autocomplete: "off" });
    const materiales = [...new Set(EJERCICIOS.map((e) => e.material))].sort((x, y) => x.localeCompare(y, "es"));
    const selGrupo = h("select", { class: "campo selector", "aria-label": "Filtrar por músculo" },
      h("option", { value: "" }, "Todos los músculos"),
      Object.entries(GRUPOS).map(([k, t]) => h("option", { value: k, selected: filtro.grupo === k }, t)));
    const selMat = h("select", { class: "campo selector", "aria-label": "Filtrar por máquina o material" },
      h("option", { value: "" }, "Todo el material"),
      materiales.map((m) => h("option", { value: m, selected: filtro.material === m }, m)));
    const lista = h("ul", { class: "lista-ejercicios" });
    const contador = h("p", { class: "nota" });
    const actualizar = () => {
      const q = sinAcentos(filtro.texto.trim());
      const res = EJERCICIOS.filter((e) => (!filtro.grupo || e.grupo === filtro.grupo) && (!filtro.material || e.material === filtro.material) &&
        (!q || sinAcentos(e.nombre + " " + e.en + " " + e.musculo).includes(q)));
      contador.textContent = res.length === 1 ? "1 ejercicio" : res.length + " ejercicios";
      poner(lista, res.length ? res.map((e) => h("li", {},
        h("button", { class: "fila-ejercicio", type: "button", onclick: () => abrirFicha(e) },
          h("img", { class: "miniatura", src: e.imagenes[0], alt: "", loading: "lazy", width: "64", height: "43" }),
          h("span", { class: "fila-textos" },
            h("span", { class: "fila-nombre", text: e.nombre }),
            h("span", { class: "fila-en", text: e.en }),
            h("span", { class: "fila-detalle", text: GRUPOS[e.grupo] + " · " + e.material })),
          h("span", { class: "flecha", "aria-hidden": "true", text: "›" }))))
        : h("li", { class: "nota vacio", text: "No hay ejercicios con esos filtros." }));
    };
    buscador.addEventListener("input", () => { filtro.texto = buscador.value; actualizar(); });
    selGrupo.addEventListener("change", () => { filtro.grupo = selGrupo.value; actualizar(); });
    selMat.addEventListener("change", () => { filtro.material = selMat.value; actualizar(); });
    poner(v,
      h("header", { class: "cabecera" }, h("h1", { text: "Ejercicios" })),
      buscador,
      h("div", { class: "filtros" }, selGrupo, selMat),
      contador, lista);
    actualizar();
  }

  // ---------- PROGRESO ----------
  let ejercicioGrafica = null;
  function pintarProgreso() {
    const v = $("#vista-progreso");
    const conHistorial = EJERCICIOS.filter((e) => P.entrenos.some((x) => x.ejercicios.some((y) => y.id === e.id && y.series.some((s) => s.kg > 0))));
    const principales = conHistorial.filter((e) => e.principal);
    if (!ejercicioGrafica || !conHistorial.some((e) => e.id === ejercicioGrafica)) ejercicioGrafica = (principales[0] || conHistorial[0] || {}).id || null;
    const sel = h("select", { class: "campo selector", "aria-label": "Ejercicio de la gráfica" },
      conHistorial.map((e) => h("option", { value: e.id, selected: e.id === ejercicioGrafica }, e.nombre)));
    sel.addEventListener("change", () => { ejercicioGrafica = sel.value; pintarProgreso(); });
    poner(v,
      h("header", { class: "cabecera" }, h("h1", { text: "Progreso" })),
      h("section", { class: "cifras" },
        cifra(String(P.entrenos.length), P.entrenos.length === 1 ? "entreno" : "entrenos"),
        cifra(String(racha().semanas), "semanas cumpliendo el plan")),
      h("section", { class: "tarjeta" },
        h("h2", { text: "Mis récords" }),
        principales.length
          ? h("ul", { class: "lista-records" }, principales.map((e) => { const m = mejorMarca(e.id); return h("li", {}, h("span", { class: "fila-nombre", text: e.nombre }), h("span", { class: "record", text: kg(m.kg) + " kg × " + m.reps })); }))
          : h("p", { class: "nota", text: "Aquí verás tu mejor peso en los ejercicios principales (hip thrust, sentadilla, peso muerto rumano…) cuando entrenes." })),
      h("section", { class: "tarjeta" },
        h("h2", { text: "Peso a lo largo del tiempo" }),
        conHistorial.length ? [sel, grafica(ejercicioGrafica)] : h("p", { class: "nota", text: "La gráfica aparece cuando hayas apuntado algún peso." })),
      h("section", { class: "tarjeta" },
        h("h2", { text: "Copia de seguridad" }),
        h("p", { class: "nota", text: "Tu progreso solo está en este móvil. Copia el texto y guárdalo en Notas o mándatelo por correo. Para recuperarlo, pégalo aquí." }),
        h("div", { class: "fila-botones" },
          h("button", { class: "boton secundario", type: "button", onclick: copiarProgreso }, "Copiar mi progreso"),
          h("button", { class: "boton secundario", type: "button", onclick: recuperarProgreso }, "Recuperarlo"))),
      h("p", { class: "nota fuente", text: "Fotos e instrucciones de los ejercicios: Free Exercise DB (dominio público)." }));
  }
  // Gráfica sencilla: el peso más alto de cada día
  function grafica(id) {
    const puntos = [];
    for (const e of P.entrenos) {
      const x = e.ejercicios.find((y) => y.id === id);
      if (!x) continue;
      const max = Math.max(0, ...x.series.map((s) => s.kg || 0));
      if (max > 0) puntos.push({ fecha: e.fecha, kg: max });
    }
    if (!puntos.length) return h("p", { class: "nota", text: "Sin pesos apuntados en este ejercicio." });
    const W = 320, H = 170, iz = 40, de = 12, ar = 14, ab = 28;
    const min = Math.min(...puntos.map((p) => p.kg)), max = Math.max(...puntos.map((p) => p.kg));
    const lo = Math.max(0, Math.floor((min - (max - min || 5) * 0.2))), hi = Math.ceil(max + (max - min || 5) * 0.2);
    const xs = (k) => iz + (puntos.length === 1 ? (W - iz - de) / 2 : (k * (W - iz - de)) / (puntos.length - 1));
    const ys = (v) => ar + (H - ar - ab) * (1 - (v - lo) / (hi - lo || 1));
    const linea = puntos.map((p, k) => (k ? "L" : "M") + xs(k).toFixed(1) + " " + ys(p.kg).toFixed(1)).join(" ");
    const corta = (f) => { const d = aFecha(f); return d.getDate() + "/" + (d.getMonth() + 1); };
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso más alto por día, de ${kg(puntos[0].kg)} a ${kg(puntos[puntos.length - 1].kg)} kg">
      <line class="eje" x1="${iz}" y1="${ys(hi)}" x2="${W - de}" y2="${ys(hi)}"/>
      <line class="eje" x1="${iz}" y1="${ys(lo)}" x2="${W - de}" y2="${ys(lo)}"/>
      <text class="etq" x="${iz - 6}" y="${ys(hi) + 4}" text-anchor="end">${hi}</text>
      <text class="etq" x="${iz - 6}" y="${ys(lo) + 4}" text-anchor="end">${lo}</text>
      <path class="linea" d="${linea}"/>
      ${puntos.map((p, k) => `<circle class="punto-g" cx="${xs(k).toFixed(1)}" cy="${ys(p.kg).toFixed(1)}" r="4"/>`).join("")}
      <text class="etq" x="${xs(0)}" y="${H - 8}" text-anchor="${puntos.length === 1 ? "middle" : "start"}">${corta(puntos[0].fecha)}</text>
      ${puntos.length > 1 ? `<text class="etq" x="${xs(puntos.length - 1)}" y="${H - 8}" text-anchor="end">${corta(puntos[puntos.length - 1].fecha)}</text>` : ""}
    </svg>`;
    const mejor = Math.max(...puntos.map((p) => p.kg));
    return h("div", { class: "grafica" },
      h("div", { svg }),
      h("p", { class: "nota", text: puntos.length + (puntos.length === 1 ? " día" : " días") + " · último: " + kg(puntos[puntos.length - 1].kg) + " kg · mejor: " + kg(mejor) + " kg" }));
  }
  function copiarProgreso() {
    const texto = JSON.stringify({ app: "gimnasio", version: 1, ajustes: P.ajustes, entrenos: P.entrenos, actual: P.actual });
    const area = h("textarea", { class: "campo area", readonly: true, rows: "6", "aria-label": "Tu copia de seguridad" });
    area.value = texto;
    let copiado = false;
    try { if (navigator.clipboard) navigator.clipboard.writeText(texto).then(() => { copiado = true; avisar("Copiado. Pégalo en Notas para guardarlo."); }).catch(() => {}); } catch (e) { /* nada */ }
    modal("Copia de seguridad",
      h("p", { class: "nota", text: "Si no se ha copiado solo, mantén pulsado el texto, «Seleccionar todo» y «Copiar»." }),
      area);
    setTimeout(() => { area.focus(); area.select(); }, 50);
    return copiado;
  }
  function leerCopia(texto) {
    try {
      const d = JSON.parse(String(texto).trim());
      return progresoValido(d) ? Object.assign(progresoNuevo(), d) : null;
    } catch (e) { return null; }
  }
  function recuperarProgreso() {
    const area = h("textarea", { class: "campo area", rows: "6", placeholder: "Pega aquí tu copia", "aria-label": "Pega aquí tu copia" });
    const fondo = h("div", { class: "fondo-modal" });
    anadir(fondo, h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": "Recuperar mi progreso" },
      h("h2", { text: "Recuperar mi progreso" }),
      h("p", { class: "nota", text: "Pega el texto que copiaste. Sustituirá lo que tienes ahora en este móvil." }),
      area,
      h("button", { class: "boton primario ancho", type: "button", onclick: () => {
        const d = leerCopia(area.value);
        if (!d) { avisar("Ese texto no es una copia válida de esta app."); return; }
        if (!confirm("Se sustituirá tu progreso actual por el de la copia (" + d.entrenos.length + " entrenos). ¿Seguir?")) return;
        P = d;
        guardar();
        fondo.remove();
        pintarVista();
        avisar("Progreso recuperado.");
      } }, "Recuperar"),
      h("button", { class: "boton texto ancho", type: "button", onclick: () => fondo.remove() }, "Cancelar")));
    document.body.append(fondo);
    area.focus();
  }

  // ---------- Arranque ----------
  for (const b of document.querySelectorAll("#barra button")) b.addEventListener("click", () => { pilaPantallas.length = 0; repintarPantalla(); irA(b.dataset.vista); });
  // Al volver a la app (tras bloquear la pantalla), recalcula el descanso y la fecha
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (P.actual && pilaPantallas.length) { pedirPantallaEncendida(); vigilarDescanso(); }
    if (!pilaPantallas.length) pintarVista();
  });
  irA("hoy");
  if (!P.ajustes) abrirAjustes(true);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }

  // Para las pruebas
  window.GymApp = { EJERCICIOS, EJ, TIPOS, planDelDia, hoy, sumarDias, ultimaVez, textoUltimaVez, sugerencia, racha, leerCopia, progreso: () => P };
})();
