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
    gluteo: "Glúteo", cuadriceps: "Cuádriceps", isquios: "Femoral", aductores: "Aductores y abductores",
    gemelos: "Gemelos", pecho: "Pecho", espalda: "Espalda", lumbar: "Zona lumbar", hombros: "Hombros",
    trapecio: "Trapecio", biceps: "Bíceps", triceps: "Tríceps", antebrazo: "Antebrazo", abdomen: "Abdomen", cuello: "Cuello"
  };
  // Músculos grandes: en ellos se avisa si las series de la semana se quedan cortas o se pasan
  const GRANDES = ["gluteo", "cuadriceps", "isquios", "pecho", "espalda", "hombros"];

  // ---------- Niveles ----------
  const NIVELES = {
    principiante: { nombre: "Principiante", frase: "Menos de 6 meses con pesas.", dias: [2, 3] },
    intermedio: { nombre: "Intermedio", frase: "De 6 meses a 2 años.", dias: [3, 4] },
    avanzado: { nombre: "Avanzado", frase: "Varios años y buena técnica.", dias: [4, 5] }
  };
  const NIVEL_ANTIGUO = { empezando: "principiante", experiencia: "intermedio" };

  // ---------- Tipos de día y plantillas ----------
  // Cada hueco: grupo(s), si es el ejercicio grande, y prioridad (1 = siempre sale).
  // Cuántos huecos salen depende del tiempo: 45 min → 5, 60 → 6, 90 → 8.
  const TIPOS = {
    "gluteo-pierna": {
      nombre: "Glúteo y pierna", clase: "t1",
      huecos: [["gluteo", 1, 1], ["gluteo", 0, 2], ["cuadriceps", 1, 3], ["isquios", 1, 4], ["cuadriceps", 0, 5], ["isquios", 0, 6], ["aductores", 0, 7], ["gemelos", 0, 8]]
    },
    "gluteo-pecho-hombros": {
      nombre: "Glúteo, pecho y hombros", clase: "t2",
      huecos: [["gluteo", 1, 1], ["gluteo", 0, 2], ["pecho", 1, 3], ["hombros", 1, 4], ["pecho", 0, 5], ["hombros", 0, 6], ["triceps", 0, 7], ["abdomen", 0, 8]]
    },
    "superior": {
      nombre: "Torso", clase: "t3",
      huecos: [["pecho", 1, 1], ["espalda", 1, 2], ["hombros", 1, 3], ["espalda", 0, 4], ["pecho", 0, 5], ["hombros", 0, 6], ["biceps", 0, 7], ["triceps", 0, 8]]
    },
    "espalda-brazos": {
      nombre: "Espalda y brazos", clase: "t4",
      huecos: [["espalda", 1, 1], ["espalda", 0, 2], ["espalda", 0, 5], ["biceps", 0, 3], ["triceps", 0, 4], ["trapecio", 0, 6], ["biceps", 0, 7], ["abdomen", 0, 8]]
    },
    "completo": {
      nombre: "Cuerpo completo", clase: "t5",
      huecos: [["gluteo", 1, 1], ["cuadriceps", 1, 2], ["pecho", 1, 3], ["espalda", 1, 4], ["hombros", 0, 5], ["isquios", 0, 6], ["abdomen", 0, 7], ["biceps", 0, 8]]
    },
    "pierna": {
      nombre: "Pierna", clase: "t1",
      huecos: [["cuadriceps", 1, 1], ["gluteo", 1, 2], ["isquios", 1, 3], ["cuadriceps", 0, 4], ["isquios", 0, 5], ["gluteo", 0, 6], ["gemelos", 0, 7], ["lumbar", 0, 8]]
    },
    "empuje": {
      nombre: "Empuje (pecho, hombro y tríceps)", clase: "t2",
      huecos: [["pecho", 1, 1], ["hombros", 1, 2], ["pecho", 0, 3], ["hombros", 0, 4], ["triceps", 0, 5], ["pecho", 0, 6], ["triceps", 0, 7], ["abdomen", 0, 8]]
    },
    "tiron": {
      nombre: "Tirón (espalda y bíceps)", clase: "t4",
      huecos: [["espalda", 1, 1], ["espalda", 0, 2], ["biceps", 0, 3], ["espalda", 0, 4], ["trapecio", 0, 5], ["biceps", 0, 6], ["antebrazo", 0, 7], ["abdomen", 0, 8]]
    }
  };
  const CUANTOS = { 45: 5, 60: 6, 90: 8 };
  // ---------- Días a mi medida ("Elegir músculos") ----------
  // Se guardan como "m:pecho,hombros,triceps" (en el orden de GRUPOS). Los tipos de siempre no cambian.
  const PEQUENOS = ["gemelos", "antebrazo", "cuello"];
  const esMusculos = (t) => typeof t === "string" && t.startsWith("m:");
  const gruposDe = (t) => (esMusculos(t) ? t.slice(2).split(",").filter((g) => GRUPOS[g]) : []);
  const tipoMusculos = (grupos) => "m:" + Object.keys(GRUPOS).filter((g) => grupos.includes(g)).join(",");
  const tipoValido = (t) => Boolean(TIPOS[t]) || (esMusculos(t) && gruposDe(t).length > 0 && gruposDe(t).length === t.slice(2).split(",").length);
  function nombreAuto(grupos) {
    const l = grupos.map((g, i) => (i ? GRUPOS[g].toLowerCase() : GRUPOS[g]));
    return l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l[l.length - 1] : l[0] || "Entreno";
  }
  // Orden: glúteo; los grandes (cuádriceps, femoral, pecho, espalda, hombros); los medianos; los pequeños al final
  function ordenGrupos(grupos) {
    const rango = (g) => (g === "gluteo" ? 0 : GRANDES.includes(g) ? 1 : PEQUENOS.includes(g) ? 3 : 2);
    const claves = Object.keys(GRUPOS);
    return grupos.slice().sort((a, b) => rango(a) - rango(b) || claves.indexOf(a) - claves.indexOf(b));
  }
  // Huecos: uno por músculo (el de los grandes, un ejercicio grande) y el resto repartido entre los no pequeños
  function huecosMusculos(grupos) {
    const orden = ordenGrupos(grupos);
    const huecos = orden.map((g) => [g, GRANDES.includes(g) ? 1 : 0]);
    const reparto = orden.filter((g) => !PEQUENOS.includes(g));
    const ciclo = reparto.length ? reparto : orden;
    for (let i = 0; huecos.length < 8; i++) huecos.push([ciclo[i % ciclo.length], 0]);
    return huecos.map(([g, grande], k) => [g, grande, k + 1]);
  }
  function defTipo(t) {
    if (TIPOS[t]) return TIPOS[t];
    if (!tipoValido(t)) return null;
    const g = gruposDe(t);
    return { nombre: nombreAuto(ordenGrupos(g)), clase: "t6", huecos: huecosMusculos(g), musculos: g };
  }
  const nombreTipo = (t, aj = P.ajustes) => {
    if (aj && aj.nombres && aj.nombres[t]) return aj.nombres[t];
    const d = defTipo(t);
    return d ? d.nombre : "Entreno";
  };

  // ---------- Planes de la semana ----------
  const PLANES = {
    gluteo: { nombre: "Glúteo prioritario", frase: "Glúteo 3 días, siempre primero. Un día con pecho y hombros." },
    completo: { nombre: "Cuerpo completo", frase: "Todo el cuerpo cada día. Para 2 o 3 días." },
    "torso-pierna": { nombre: "Torso y pierna", frase: "Un día torso, otro pierna. Para 4 días." },
    ppl: { nombre: "Empuje, tirón y pierna", frase: "Empuje, tirón y pierna. Para 5 o 6 días." },
    manual: { nombre: "A mi manera", frase: "Tú eliges qué toca cada día." }
  };
  // Qué toca cada día según el plan (los días van de lunes a domingo)
  function diasDelPlan(plan, diasElegidos) {
    const dias = ORDEN_SEMANA.filter((d) => diasElegidos.includes(d));
    const n = dias.length;
    const tipos = [];
    if (plan === "completo") dias.forEach(() => tipos.push("completo"));
    else if (plan === "torso-pierna") dias.forEach((d, i) => tipos.push(i % 2 ? "pierna" : "superior"));
    else if (plan === "ppl") dias.forEach((d, i) => tipos.push(["empuje", "tiron", "pierna"][i % 3]));
    else {
      // Glúteo prioritario: 3 días de glúteo repartidos; el último de ellos, con pecho y hombros
      const glute = [...new Set([0, 1, 2].map((i) => Math.round((i * n) / 3)))].filter((i) => i < n);
      const otros = ["superior", "espalda-brazos"];
      let k = 0;
      dias.forEach((d, i) => {
        if (glute.includes(i)) tipos.push(i === glute[glute.length - 1] ? "gluteo-pecho-hombros" : "gluteo-pierna");
        else tipos.push(otros[k++ % 2]);
      });
    }
    const r = {};
    dias.forEach((d, i) => { r[d] = tipos[i]; });
    return r;
  }
  function planRecomendado(n) {
    if (n <= 3) return "completo";
    if (n === 4) return "torso-pierna";
    return "ppl";
  }

  // Series, repeticiones y descanso según nivel y tipo de ejercicio.
  // 2–3 series por ejercicio; 8–12 repeticiones (ACSM 2026 y 2009).
  // Los descansos no salen de esas fuentes: son una pauta práctica.
  function objetivo(ej, grande, nivel) {
    nivel = NIVEL_ANTIGUO[nivel] || nivel;
    const novato = nivel !== "intermedio" && nivel !== "avanzado";
    if (ej.medida === "segundos") return { series: 3, reps: novato ? 30 : 45, medida: "segundos", descanso: 60 };
    if (grande) return novato ? { series: 3, reps: 10, descanso: 90 } : { series: 3, reps: 8, descanso: 120 };
    return novato ? { series: 3, reps: 12, descanso: 60 } : { series: 3, reps: 12, descanso: 75 };
  }
  const textoObjetivo = (o) => o.series + " × " + o.reps + (o.medida === "segundos" ? " s" : "");

  // ---------- Guardado ----------
  const CLAVE = "gym_progreso";
  const CLAVE_AVISO = "gym_aviso_icono";
  function progresoNuevo() {
    return { app: "gimnasio", version: 1, ajustes: null, entrenos: [], actual: null, nutricion: null };
  }
  const NIVELES_VALIDOS = ["principiante", "intermedio", "avanzado", "empezando", "experiencia"];
  function ajustesValidos(a) {
    return a && typeof a === "object" && a.dias && typeof a.dias === "object" && [45, 60, 90].includes(a.minutos) && NIVELES_VALIDOS.includes(a.nivel) &&
      (a.plan === undefined || Object.prototype.hasOwnProperty.call(PLANES, a.plan));
  }
  // Ajustes de la primera versión: el nivel cambia de nombre y se averigua el plan
  function migrarAjustes(a) {
    if (!a) return a;
    const r = Object.assign({}, a, { dias: Object.assign({}, a.dias) });
    if (NIVEL_ANTIGUO[r.nivel]) r.nivel = NIVEL_ANTIGUO[r.nivel];
    for (const d of Object.keys(r.dias)) if (!tipoValido(r.dias[d])) delete r.dias[d];
    const nombres = {};
    if (r.nombres && typeof r.nombres === "object") for (const [k, v] of Object.entries(r.nombres)) if (tipoValido(k) && typeof v === "string" && v.trim()) nombres[k] = v.trim().slice(0, 40);
    r.nombres = nombres;
    if (!r.plan) {
      const elegidos = Object.keys(r.dias).map(Number);
      const g = diasDelPlan("gluteo", elegidos);
      r.plan = elegidos.length && elegidos.every((d) => g[d] === r.dias[d]) ? "gluteo" : "manual";
    }
    return r;
  }
  function progresoValido(d) {
    if (!d || typeof d !== "object" || d.app !== "gimnasio" || d.version !== 1) return false;
    if (d.ajustes !== null && !ajustesValidos(d.ajustes)) return false;
    if (!Array.isArray(d.entrenos)) return false;
    return d.entrenos.every((e) => e && esFecha(e.fecha) && Array.isArray(e.ejercicios) &&
      e.ejercicios.every((x) => x && typeof x.id === "string" && Array.isArray(x.series)));
  }
  // Pone al día un progreso válido sin perder nada de lo guardado
  function normalizar(d) {
    const r = Object.assign(progresoNuevo(), d);
    r.ajustes = migrarAjustes(r.ajustes);
    r.nutricion = nutricionValida(r.nutricion);
    return r;
  }
  let sePuedeGuardar = true;
  function cargar() {
    try {
      const t = localStorage.getItem(CLAVE);
      if (t) {
        const d = JSON.parse(t);
        if (progresoValido(d)) return normalizar(d);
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
  const tipoDelDia = (t, aj = P.ajustes) => (aj && aj.dias[aFecha(t).getDay()]) || null;
  // Si hay varios días del mismo tipo, cada uno lleva su ejercicio grande (siempre el mismo)
  function ocurrencia(t, tipo, aj) {
    if (!aj) return 0;
    const dias = ORDEN_SEMANA.filter((d) => aj.dias[d] === tipo);
    const i = dias.indexOf(aFecha(t).getDay());
    return i < 0 ? 0 : i;
  }
  // Qué ejercicios pueden salir según el nivel:
  // principiante → sin los más técnicos; intermedio → sin los de nivel avanzado; avanzado → todos.
  function aptoPara(e, nivel) {
    if (nivel === "avanzado") return true;
    if (nivel === "intermedio") return e.nivel !== "Avanzado";
    return !e.tecnico && e.nivel !== "Avanzado";
  }
  function candidatos(grupos, grande, nivel) {
    const todos = EJERCICIOS.filter((e) => grupos.includes(e.grupo));
    let lista = todos.filter((e) => aptoPara(e, nivel));
    if (!lista.length) lista = todos;
    if (grande) {
      const g = lista.filter((e) => e.principal);
      if (g.length) return g;
    }
    let peq = lista.filter((e) => !e.principal);
    if (!peq.length) peq = lista;
    if (nivel === "principiante") {
      const faciles = peq.filter((e) => e.nivel === "Principiante");
      if (faciles.length >= 2) peq = faciles;
    }
    return peq;
  }
  // Reglas: primero los ejercicios grandes y lo prioritario (ACSM 2026 y 2009);
  // en el plan de glúteo, el glúteo siempre va delante.
  // Los grandes se repiten cada semana (para poder progresar) y los pequeños van rotando.
  function planDelDia(tipo, t, aj) {
    aj = aj || P.ajustes || { minutos: 60, nivel: "principiante", plan: "gluteo", dias: {} };
    const nivel = NIVEL_ANTIGUO[aj.nivel] || aj.nivel;
    const def = defTipo(tipo);
    if (!def) return [];
    const n = CUANTOS[aj.minutos] || 6;
    const occ = ocurrencia(t, tipo, aj);
    const semana = numeroSemana(t);
    const usados = new Set();
    const elegidos = [];
    def.huecos.forEach(([g, grande, prio], k) => {
      if (prio > n) return;
      const grupos = Array.isArray(g) ? g : [g];
      const lista = candidatos(grupos, grande, nivel).filter((e) => !usados.has(e.id));
      if (!lista.length) return;
      const inicio = grande ? occ : semana + k + occ * 3;
      const ej = lista[((inicio % lista.length) + lista.length) % lista.length];
      usados.add(ej.id);
      elegidos.push({ id: ej.id, grande: Boolean(grande), orden: k });
    });
    const propio = Boolean(def.musculos);
    const gluteoPrimero = tipo.startsWith("gluteo") || (propio && def.musculos.includes("gluteo"));
    const peso = (x) => {
      const e = EJ.get(x.id);
      return (gluteoPrimero && e.grupo === "gluteo" ? 0 : 2) + (x.grande || e.tipo === "grande" ? 0 : 1) + (propio && PEQUENOS.includes(e.grupo) ? 4 : 0);
    };
    elegidos.sort((a, b) => peso(a) - peso(b) || a.orden - b.orden);
    return elegidos.map((x) => {
      const o = objetivo(EJ.get(x.id), x.grande, nivel);
      return { id: x.id, grande: x.grande, objetivo: { series: o.series, reps: o.reps, medida: o.medida }, descanso: o.descanso };
    });
  }
  // Series por músculo en una semana del plan (cuenta el músculo principal de cada ejercicio)
  function seriesSemana(aj = P.ajustes, t = hoy()) {
    const cuenta = {};
    for (const g of Object.keys(GRUPOS)) cuenta[g] = 0;
    if (!aj) return cuenta;
    const lunes = lunesDe(t);
    for (let i = 0; i < 7; i++) {
      const f = sumarDias(lunes, i);
      const tipo = tipoDelDia(f, aj);
      if (!tipo) continue;
      for (const p of planDelDia(tipo, f, aj)) cuenta[EJ.get(p.id).grupo] += p.objetivo.series;
    }
    return cuenta;
  }
  // 10–20 series por músculo y semana; por encima de 20 no se ve ventaja clara
  // (ACSM 2026; Schoenfeld 2017; Baz-Valle 2022)
  function avisoSeries(n) {
    if (n < 10) return { clase: "bajo", texto: n === 0 ? "Sin series esta semana. Lo mínimo recomendado son 10." : "Por debajo de 10, el mínimo recomendado." };
    if (n > 20) return { clase: "alto", texto: "Más de 20: no se ha visto una ventaja clara por encima de 20." };
    return { clase: "bien", texto: "Dentro del rango de 10 a 20." };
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
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/></svg>',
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
    ({ hoy: pintarHoy, calendario: pintarCalendario, ejercicios: pintarEjercicios, progreso: pintarProgreso, nutricion: pintarNutricion })[vistaActual]();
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
  // Una sola cosa importante: qué toca hoy, su foto y el botón para empezar.
  function pintarHoy() {
    const v = $("#vista-hoy");
    const t = hoy();
    const tipo = tipoDelDia(t);
    const hechos = entrenosDe(t);
    const r = racha();
    let bloque;
    if (P.actual) {
      const hechas = P.actual.ejercicios.reduce((n, e) => n + e.series.filter((s) => s.hecho).length, 0);
      const x = P.actual.ejercicios[P.actual.i] || P.actual.ejercicios[0];
      bloque = [
        h("p", { class: "sobretitulo", text: "Entreno a medias" }),
        h("h2", { class: "titulo-dia " + claseTipo(P.actual.tipo), text: nombreTipo(P.actual.tipo) }),
        x ? fotoGrande(EJ.get(x.id)) : null,
        h("p", { class: "detalle", text: hechas + (hechas === 1 ? " serie hecha" : " series hechas") }),
        h("button", { class: "boton primario grande ancho", type: "button", onclick: abrirEntreno }, "Seguir con el entreno")];
    } else if (hechos.length) {
      const e = hechos[hechos.length - 1];
      bloque = [
        h("p", { class: "sobretitulo", text: "Hoy" }),
        h("h2", { class: "titulo-dia hecho", text: "Entreno hecho" }),
        h("p", { class: "detalle", text: nombreTipo(e.tipo) + " · " + e.ejercicios.length + " ejercicios · " + duracion(e) }),
        h("button", { class: "boton secundario grande ancho", type: "button", onclick: () => abrirDetalleEntreno(e) }, "Ver el entreno"),
        h("button", { class: "boton texto ancho", type: "button", onclick: () => elegirTipoYEmpezar() }, "Entrenar otra vez")];
    } else if (tipo) {
      const plan = planDelDia(tipo, t);
      bloque = [
        h("p", { class: "sobretitulo", text: "Hoy toca" }),
        h("h2", { class: "titulo-dia " + claseTipo(tipo), text: nombreTipo(tipo) }),
        plan.length ? fotoGrande(EJ.get(plan[0].id)) : null,
        h("p", { class: "detalle", text: plan.length + " ejercicios · " + P.ajustes.minutos + " min" }),
        h("button", { class: "boton primario grande ancho", type: "button", onclick: () => empezarEntreno(tipo) }, "Empezar"),
        h("details", { class: "plegable" },
          h("summary", { text: "Ver los " + plan.length + " ejercicios" }),
          h("ol", { class: "lista-plan" }, plan.map((p) => filaPlan(p))))];
    } else {
      bloque = [
        h("p", { class: "sobretitulo", text: "Hoy toca" }),
        h("h2", { class: "titulo-dia", text: "Descanso" }),
        h("p", { class: "detalle", text: "El músculo crece mientras descansas." }),
        h("button", { class: "boton secundario grande ancho", type: "button", onclick: () => elegirTipoYEmpezar() }, "Entrenar igualmente"),
        proximoEntreno()];
    }
    poner(v,
      h("header", { class: "cabecera compacta" },
        h("p", { class: "fecha", text: mayus(fechaBonita(t)) }),
        h("button", { class: "boton-icono", type: "button", "aria-label": "Ajustes", onclick: () => abrirAjustes(false) }, icono("ajustes"))),
      avisoIcono(),
      h("section", { class: "hoy" }, bloque),
      r.meta ? h("p", { class: "cifras-linea" },
        h("span", {}, h("strong", { text: r.estaSemana + "/" + r.meta }), " esta semana"),
        h("span", {}, h("strong", { text: String(r.semanas) }), r.semanas === 1 ? " semana seguida" : " semanas seguidas")) : null);
  }
  const claseTipo = (t) => { const d = defTipo(t); return d ? d.clase : ""; };
  // Foto grande del ejercicio; al tocarla se abre cómo se hace
  function fotoGrande(ej) {
    return h("button", { class: "foto-hoy", type: "button", "aria-label": "Cómo se hace: " + ej.nombre, onclick: () => abrirFicha(ej) },
      h("img", { src: ej.imagenes[0], alt: "", width: "640", height: "427", decoding: "async" }),
      h("span", { class: "foto-hoy-nombre", text: ej.nombre }));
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
      if (tipo) return h("p", { class: "nota", text: "Próximo: " + fechaBonita(t) + " · " + nombreTipo(tipo) });
    }
    return null;
  }
  function esIcono() {
    return window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  }
  // Solo en Safari del iPhone o iPad (no desde el icono ni en otros navegadores)
  function esSafariIOS() {
    const ua = navigator.userAgent || "";
    const ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua);
  }
  function avisoIcono() {
    if (!esSafariIOS() || esIcono() || leerAviso()) return null;
    const franja = h("div", { class: "franja-icono", role: "note" },
      h("span", { class: "franja-texto", text: "Ábrela desde el icono de inicio." }),
      h("button", { class: "boton texto", type: "button", onclick: instruccionesIcono }, "Cómo"),
      h("button", { class: "boton-icono pequeno", type: "button", "aria-label": "Cerrar el aviso", onclick: () => { ocultarAvisoIcono(); franja.remove(); } }, icono("cerrar")));
    return franja;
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
      h("button", { class: "boton primario ancho", type: "button", onclick: () => {
        fondo.remove();
        abrirElegirMusculos({ minutos: P.ajustes ? P.ajustes.minutos : 60, alGuardar: (t, nom) => { if (P.ajustes) ponerNombre(P.ajustes, t, nom); guardar(); empezarEntreno(t); } });
      } }, "Elegir músculos"),
      h("div", { class: "opciones-tipo" },
        [...new Set(Object.values((P.ajustes && P.ajustes.dias) || {}).filter(esMusculos))].map((t) =>
          h("button", { class: "boton secundario ancho tipo t6", type: "button", onclick: () => { fondo.remove(); empezarEntreno(t); } }, nombreTipo(t))),
        Object.entries(TIPOS).map(([k, x]) =>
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
          h("p", { class: "sobretitulo", text: (A.i + 1) + " de " + total + " · " + GRUPOS[ej.grupo] }),
          h("div", { class: "puntos", "aria-label": "Ejercicio " + (A.i + 1) + " de " + total },
            A.ejercicios.map((e, k) => h("span", { class: "punto" + (k === A.i ? " actual" : "") + (e.series.length && e.series.every((s) => s.hecho) ? " hecho" : "") })))),
        h("button", { class: "boton-icono", type: "button", "aria-label": "Ver todos los ejercicios", onclick: verListaEntreno }, icono("lista"))),
      visorFotos(ej, false),
      h("h2", { class: "nombre-ejercicio", text: ej.nombre }),
      h("p", { class: "objetivo-grande" }, h("strong", { text: textoObjetivo(x.objetivo) }), " · descanso " + reloj(x.descanso)),
      ej.aviso ? h("p", { class: "aviso-ejercicio", role: "note" }, h("strong", { text: "Con cuidado: " }), ej.aviso) : null,
      h("div", { class: "acciones-mini" },
        h("button", { class: "boton mini", type: "button", onclick: () => abrirFicha(ej) }, icono("info"), "Cómo se hace"),
        h("button", { class: "boton mini", type: "button", "aria-label": "Cambiar este ejercicio", onclick: cambiarEjercicio }, icono("cambiar"), "Cambiar")),
      h("div", { class: "objetivo" },
        h("p", { class: "ultima-vez", text: u ? textoUltimaVez(u) : "Primera vez: elige un peso cómodo." }),
        sug && sug.texto ? h("p", { class: "sugerencia", text: "⬆ " + sug.texto }) : null),
      h("div", { class: "series" },
        h("div", { class: "series-cabecera", "aria-hidden": "true" },
          h("span", { text: "Serie" }), h("span", { text: "Kg" }), h("span", { text: x.objetivo.medida === "segundos" ? "Seg." : "Reps" }), h("span", { text: "Hecha" })),
        x.series.map((s, k) => filaSerie(x, s, k)),
        h("button", { class: "boton texto", type: "button", onclick: () => { const ult = x.series[x.series.length - 1] || { kg: "", reps: String(x.objetivo.reps) }; x.series.push({ kg: ult.kg, reps: ult.reps, hecho: false }); guardar(); repintarPantalla(); } }, "+ Añadir una serie")),
      h("div", { class: "pie-entreno" },
        A.i > 0 ? h("button", { class: "boton secundario", type: "button", onclick: () => moverA(A.i - 1) }, icono("atras"), "Anterior") : h("span"),
        A.i < total - 1
          ? h("button", { class: "boton primario", type: "button", onclick: () => moverA(A.i + 1) }, "Siguiente", icono("adelante"))
          : h("button", { class: "boton primario", type: "button", onclick: terminarEntreno }, "Terminar entreno")),
      h("div", { id: "descanso", class: "descanso", hidden: true, role: "timer", "aria-live": "off" }));
  }
  const reloj = (s) => Math.floor(s / 60) + ":" + dos(s % 60);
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
      h("button", { class: "boton secundario ancho", type: "button", onclick: anadirMusculo }, "+ Añadir un músculo"),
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
      visorFotos(ej, false),
      mapaEjercicio(ej),
      h("div", {},
        h("h2", { class: "nombre-ejercicio", text: ej.nombre }),
        h("p", { class: "nombre-en", text: ej.en })),
      h("ul", { class: "etiquetas" },
        h("li", { class: "etiqueta fuerte", text: ej.musculo }),
        h("li", { class: "etiqueta", text: ej.material }),
        h("li", { class: "etiqueta", text: ej.tipo === "grande" ? "Grande" : "Aislamiento" }),
        h("li", { class: "etiqueta", text: ej.nivel })),
      ej.aviso ? h("p", { class: "aviso-ejercicio", role: "note" }, h("strong", { text: "Con cuidado: " }), ej.aviso) : null,
      h("section", { class: "bloque" },
        h("h3", { text: "Paso a paso" }),
        h("ol", { class: "pasos" }, ej.pasos.map((p) => h("li", { text: p })))),
      ej.errores.length ? h("details", { class: "plegable errores" },
        h("summary", { text: "Errores típicos" }),
        h("ul", { class: "pasos" }, ej.errores.map((p) => h("li", { text: p })))) : null,
      ej.secundarios && ej.secundarios.length ? h("p", { class: "nota", text: "También trabaja: " + ej.secundarios.join(", ") + "." }) : null,
      h("p", { class: "nota fuente", text: "Fotos e instrucciones: Free Exercise DB (dominio público)." })));
  }

  // ---------- Fuentes ----------
  const FUENTES = {
    acsm2026: ["ACSM, 2026", "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/"],
    acsm2009: ["ACSM, 2009", "https://pubmed.ncbi.nlm.nih.gov/19204579/"],
    schoenfeld2017: ["Schoenfeld, 2017", "https://www.pubmed.gov/27433992/"],
    baz2022: ["Baz-Valle, 2022", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8884877"],
    issn2017: ["ISSN, 2017", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5477153/"],
    morton2018: ["Morton, 2018", "https://pubmed.ncbi.nlm.nih.gov/28698222/"],
    helms2014: ["Helms, 2014", "https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492"],
    iraki2019: ["Iraki, 2019", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710"],
    helms2023: ["Helms, 2023", "https://link.springer.com/article/10.1186/s40798-023-00651-y"],
    creatina2017: ["ISSN, 2017 (creatina)", "https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0173-z"],
    frankenfield2005: ["Frankenfield, 2005", "https://pure.psu.edu/en/publications/comparison-of-predictive-equations-for-resting-metabolic-rate-in-/"]
  };
  function fuente(...claves) {
    const p = h("p", { class: "linea-fuente" }, "Fuente: ");
    claves.forEach((c, i) => {
      if (i) anadir(p, "; ");
      anadir(p, h("a", { href: FUENTES[c][1], target: "_blank", rel: "noopener" }, FUENTES[c][0]));
    });
    return p;
  }
  // Aviso de salud (primera pantalla y Nutrición)
  const TEXTO_SALUD = "Esta app no sustituye a un médico ni a un dietista-nutricionista. Si tienes alguna enfermedad, estás embarazada, tomas medicación o tienes problemas de riñón, consulta antes con un profesional.";
  const avisoSalud = () => h("p", { class: "aviso-salud", role: "note" },
    h("span", { text: "Solo información general." }),
    h("button", { class: "enlace", type: "button", onclick: () => modal("Información general", h("p", { text: TEXTO_SALUD })) }, "Leer más"));

  // Tabla de series por músculo a la semana, con avisos suaves
  function tablaSeries(aj) {
    const c = seriesSemana(aj);
    const nivel = NIVEL_ANTIGUO[aj.nivel] || aj.nivel;
    const filas = Object.keys(GRUPOS).filter((g) => GRANDES.includes(g) || c[g] > 0);
    return h("section", { class: "tarjeta" },
      h("h2", { text: "Series por semana" }),
      h("p", { class: "nota", text: nivel === "principiante"
        ? "Cuenta las series de cada músculo en una semana de tu plan. Para empezar, con llegar a 10 en los músculos grandes es suficiente."
        : "Cuenta las series de cada músculo en una semana de tu plan. Lo recomendado son de 10 a 20 en cada músculo grande." }),
      h("ul", { class: "lista-series" }, filas.map((g) => {
        const n = c[g];
        const av = GRANDES.includes(g) ? avisoSeries(n) : null;
        return h("li", { class: av ? av.clase : "" },
          h("div", { class: "serie-fila" },
            h("span", { class: "fila-nombre", text: GRUPOS[g] }),
            h("span", { class: "serie-cuenta", text: n + (n === 1 ? " serie" : " series") })),
          h("span", { class: "barra-series", "aria-hidden": "true" }, h("span", { style: "width:" + Math.min(100, (n / 20) * 100) + "%" })),
          av && av.clase !== "bien" ? h("span", { class: "fila-detalle", text: av.texto }) : null);
      })),
      h("p", { class: "nota", text: "Si un músculo se queda corto, puedes añadir un día, elegir más tiempo por sesión o probar otro plan." }),
      fuente("acsm2026", "schoenfeld2017", "baz2022"));
  }

  // ---------- MAPA DEL CUERPO (dibujo propio, de frente y de espalda) ----------
  // Cada zona lleva data-g con su grupo. "par" = se dibuja también su reflejo (lado derecho).
  const reflejo = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (m, x, y) => (160 - Number(x)) + " " + y);
  function formaSVG([tipo, a, par], g) {
    const dato = g ? ` data-g="${g}" class="zona"` : "";
    const una = (t, v) => t === "e" ? `<ellipse cx="${v[0]}" cy="${v[1]}" rx="${v[2]}" ry="${v[3]}"${dato}/>`
      : t === "r" ? `<rect x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" rx="${v[4] || 0}"${dato}/>`
        : `<path d="${v}"${dato}/>`;
    let out = una(tipo, a);
    if (par) out += una(tipo, tipo === "e" ? [160 - a[0], a[1], a[2], a[3]] : tipo === "r" ? [160 - a[0] - a[2], a[1], a[2], a[3], a[4]] : reflejo(a));
    return out;
  }
  const SILUETA = [
    ["e", [80, 24, 16, 17]], ["r", [72, 36, 16, 16, 4]],
    ["p", "M50 54 Q80 46 110 54 L114 70 L108 150 Q106 162 110 176 L50 176 Q54 162 52 150 L46 70 Z"],
    ["p", "M47 58 Q34 60 32 80 L28 120 Q34 126 42 122 L50 86 Z", 1],
    ["p", "M28 120 L22 162 Q27 170 34 166 L42 122 Z", 1],
    ["e", [26, 172, 6, 7], 1],
    ["p", "M50 174 L80 178 L78 250 Q77 282 74 318 L60 318 Q57 282 56 250 Z", 1],
    ["e", [67, 324, 10, 5], 1]
  ];
  const ZONAS = {
    frente: [
      ["cuello", ["r", [73, 37, 14, 14, 4]]], ["trapecio", ["p", "M72 48 L58 56 L72 58 Z", 1]],
      ["hombros", ["e", [49, 66, 11, 10], 1]], ["pecho", ["p", "M61 60 Q78 56 79 62 L79 88 Q68 92 59 84 Q55 72 61 60 Z", 1]],
      ["biceps", ["e", [40, 94, 7, 16], 1]], ["antebrazo", ["e", [31, 142, 6, 17], 1]], ["abdomen", ["r", [64, 94, 32, 58, 9]]],
      ["cuadriceps", ["e", [64, 212, 11, 32], 1]], ["aductores", ["e", [76, 202, 3.5, 17], 1]], ["gemelos", ["e", [66, 284, 7, 22], 1]]
    ],
    espalda: [
      ["cuello", ["r", [73, 37, 14, 13, 4]]], ["trapecio", ["p", "M80 44 L104 58 L80 92 L56 58 Z"]],
      ["espalda", ["p", "M58 70 L77 94 L77 134 Q64 128 56 112 L54 80 Z", 1]], ["hombros", ["e", [49, 66, 11, 10], 1]],
      ["lumbar", ["r", [68, 134, 24, 24, 6]]], ["triceps", ["e", [40, 94, 7, 16], 1]], ["antebrazo", ["e", [31, 142, 6, 17], 1]],
      ["gluteo", ["e", [67, 182, 13, 13], 1]], ["isquios", ["e", [65, 228, 11, 26], 1]], ["aductores", ["e", [77, 214, 3.5, 15], 1]],
      ["gemelos", ["e", [66, 282, 9, 22], 1]]
    ]
  };
  const SEC_GRUPO = { "glúteo": "gluteo", "cuádriceps": "cuadriceps", "femoral": "isquios", "aductores": "aductores", "abductores": "aductores", "gemelos": "gemelos", "pecho": "pecho", "dorsal": "espalda", "espalda media": "espalda", "zona lumbar": "lumbar", "hombros": "hombros", "trapecio": "trapecio", "bíceps": "biceps", "tríceps": "triceps", "antebrazo": "antebrazo", "abdomen": "abdomen", "cuello": "cuello" };
  // opts.clases: { grupo: "principal" | "secundario" | "bajo" | "bien" | "alto" }; opts.alTocar(grupo) opcional
  function mapaCuerpo(opts) {
    const figura = (lado, titulo) => `<figure class="mapa-figura"><svg viewBox="0 0 160 335" role="img" aria-label="${opts.etiqueta || "Mapa del cuerpo"} (${titulo.toLowerCase()})">` +
      `<g class="cuerpo">${SILUETA.map((f) => formaSVG(f)).join("")}</g><g>${ZONAS[lado].map(([g, f]) => formaSVG(f, g)).join("")}</g></svg><figcaption>${titulo}</figcaption></figure>`;
    const caja = h("div", { class: "mapa" + (opts.alTocar ? " tocable" : ""), svg: figura("frente", "De frente") + figura("espalda", "De espalda") });
    for (const z of caja.querySelectorAll("[data-g]")) {
      const g = z.getAttribute("data-g");
      const c = opts.clases && opts.clases[g];
      if (c) z.classList.add(c);
      if (opts.alTocar) z.addEventListener("click", () => opts.alTocar(g));
    }
    return caja;
  }
  function mapaEjercicio(ej) {
    const clases = {};
    for (const s of ej.secundarios || []) if (SEC_GRUPO[s]) clases[SEC_GRUPO[s]] = "secundario";
    clases[ej.grupo] = "principal";
    const sec = [...new Set((ej.secundarios || []).map((s) => SEC_GRUPO[s]).filter((g) => g && g !== ej.grupo))];
    return h("section", { class: "bloque" },
      mapaCuerpo({ clases, etiqueta: "Trabaja sobre todo: " + GRUPOS[ej.grupo] + (sec.length ? "; también: " + sec.map((g) => GRUPOS[g]).join(", ") : "") }),
      h("p", { class: "leyenda-mapa" },
        h("span", {}, h("span", { class: "muestra-mapa principal" }), "Sobre todo: " + GRUPOS[ej.grupo]),
        sec.length ? h("span", {}, h("span", { class: "muestra-mapa secundario" }), "También: " + sec.map((g) => GRUPOS[g].toLowerCase()).join(", ")) : null));
  }
  // Series de la semana en el cuerpo: poco (menos de 10), bien (10–20), mucho (más de 20)
  const estadoSeries = (n) => (n === 0 ? null : n < 10 ? ["bajo", "poco"] : n <= 20 ? ["bien", "bien"] : ["alto", "mucho"]);
  function tarjetaMapaSemana(aj) {
    const c = seriesSemana(aj);
    const clases = {};
    for (const g of Object.keys(GRUPOS)) { const e = estadoSeries(c[g]); if (e) clases[g] = e[0]; }
    const info = h("p", { class: "mapa-info", "aria-live": "polite", text: "Toca un músculo para ver sus series." });
    const decir = (g) => { const e = estadoSeries(c[g]); info.textContent = GRUPOS[g] + ": " + c[g] + (c[g] === 1 ? " serie" : " series") + (e ? " · " + e[1] : " · sin series esta semana"); };
    return h("section", { class: "bloque" },
      h("h2", { text: "Tu semana en el cuerpo" }),
      mapaCuerpo({ clases, alTocar: decir, etiqueta: "Series de tu plan esta semana" }),
      info,
      h("p", { class: "leyenda-mapa" },
        h("span", {}, h("span", { class: "muestra-mapa bajo" }), "Poco: menos de 10"),
        h("span", {}, h("span", { class: "muestra-mapa bien" }), "Bien: 10 a 20"),
        h("span", {}, h("span", { class: "muestra-mapa alto" }), "Mucho: más de 20")),
      h("div", { class: "botones-musculo" }, Object.keys(GRUPOS).filter((g) => c[g] > 0 || GRANDES.includes(g)).map((g) => {
        const e = estadoSeries(c[g]);
        return h("button", { class: "chip-musculo " + (e ? e[0] : ""), type: "button", onclick: () => decir(g) }, GRUPOS[g] + " " + c[g]);
      })),
      h("details", { class: "plegable" }, h("summary", { text: "Ver la lista con los avisos" }), tablaSeries(aj)));
  }

  // ---------- ELEGIR MÚSCULOS ----------
  function abrirElegirMusculos({ inicial = [], minutos = 60, nombre = null, alGuardar }) {
    const sel = new Set(inicial);
    let nombrePropio = nombre;
    const pintar = () => {
      const orden = ordenGrupos([...sel]);
      const k = orden.length, n = CUANTOS[minutos] || 6;
      let aviso = null;
      if (k > n) aviso = "Con " + minutos + " minutos caben unos " + n + " ejercicios: " + nombreAuto(orden.slice(n)).toLowerCase() + " se quedarían fuera. Puedes añadirlos durante el entreno.";
      else if (k && k * 2 > n) aviso = "Con " + minutos + " minutos caben unos " + n + " ejercicios; algunos músculos tendrán solo uno.";
      const auto = nombreAuto(orden);
      const campo = h("input", { class: "campo campo-dato", type: "text", maxlength: "40", autocomplete: "off", value: nombrePropio || (k ? auto : ""), placeholder: "Nombre del día", "aria-label": "Nombre del día" });
      campo.addEventListener("input", () => { nombrePropio = campo.value.trim() && campo.value.trim() !== auto ? campo.value.trim() : null; });
      const tocar = (g) => { if (sel.has(g)) sel.delete(g); else sel.add(g); repintarPantalla(); };
      return h("div", { class: "pagina elegir-musculos" },
        cabeceraPantalla("Elige los músculos"),
        mapaCuerpo({ clases: Object.fromEntries([...sel].map((g) => [g, "principal"])), alTocar: tocar, etiqueta: "Músculos elegidos" }),
        h("div", { class: "cuadricula-musculos", role: "group", "aria-label": "Músculos" }, Object.keys(GRUPOS).map((g) =>
          h("button", { class: "boton-musculo" + (sel.has(g) ? " activo" : ""), type: "button", "aria-pressed": sel.has(g) ? "true" : "false", onclick: () => tocar(g) }, GRUPOS[g]))),
        h("p", { class: "nota", text: k ? k + (k === 1 ? " músculo" : " músculos") + " · unos " + n + " ejercicios en " + minutos + " min" : "Toca los músculos que quieres entrenar." }),
        aviso ? h("p", { class: "aviso-suave", text: aviso }) : null,
        k ? h("label", { class: "dato" }, h("span", { class: "dato-nombre", text: "Nombre del día" }), campo) : null,
        h("button", { class: "boton primario grande ancho", type: "button", onclick: () => {
          if (!sel.size) { avisar("Toca al menos un músculo."); return; }
          const tipo = tipoMusculos([...sel]);
          cerrarPantalla();
          alGuardar(tipo, nombrePropio);
        } }, "Guardar"));
    };
    abrirPantalla(pintar);
  }
  const ponerNombre = (aj, tipo, nombre) => {
    aj.nombres = aj.nombres || {};
    if (nombre) aj.nombres[tipo] = nombre; else delete aj.nombres[tipo];
  };

  // Qué toca cada día: si el plan es de los hechos, se ve la lista; si no, un selector por día
  function filasSemana(b, conDescanso) {
    const dias = ORDEN_SEMANA.filter((d) => b.dias[d]);
    if (!dias.length) return h("p", { class: "nota", text: "Elige al menos un día." });
    if (b.plan !== "manual") return [
      h("ul", { class: "semana-plan" }, dias.map((d) => h("li", {},
        h("span", { class: "fila-dia-nombre", text: mayus(DIAS_LARGO[d]) }),
        h("span", { class: "sobretitulo-tipo " + claseTipo(b.dias[d]), text: nombreTipo(b.dias[d], b) })))),
      h("button", { class: "boton texto", type: "button", onclick: () => { b.plan = "manual"; repintarPantalla(); } }, "Cambiar algún día")];
    const propios = [...new Set(Object.values(b.dias).filter(esMusculos))];
    return h("ul", { class: "semana-plan" }, dias.map((d) => {
      const actual = b.dias[d];
      const sel = h("select", { class: "campo selector", "aria-label": "Qué toca el " + DIAS_LARGO[d] },
        Object.entries(TIPOS).map(([k, x]) => h("option", { value: k, selected: actual === k }, x.nombre)),
        propios.map((t) => h("option", { value: t, selected: actual === t }, nombreTipo(t, b))),
        h("option", { value: "__musculos" }, esMusculos(actual) ? "Cambiar músculos…" : "Elegir músculos…"),
        conDescanso ? h("option", { value: "descanso" }, "Descanso") : null);
      sel.addEventListener("change", () => {
        if (sel.value === "__musculos") {
          abrirElegirMusculos({ inicial: gruposDe(actual), minutos: b.minutos, nombre: b.nombres && b.nombres[actual], alGuardar: (t, nom) => { b.dias[d] = t; ponerNombre(b, t, nom); repintarPantalla(); } });
          return;
        }
        if (sel.value === "descanso") delete b.dias[d]; else b.dias[d] = sel.value;
        repintarPantalla();
      });
      return h("li", {}, h("span", { class: "fila-dia-nombre", text: mayus(DIAS_LARGO[d]) }), sel);
    }));
  }

  // Durante el entreno: añadir un ejercicio de otro músculo al final
  function anadirMusculo() {
    const A = P.actual;
    const nivel = P.ajustes ? NIVEL_ANTIGUO[P.ajustes.nivel] || P.ajustes.nivel : "principiante";
    const fondo = h("div", { class: "fondo-modal", onclick: (ev) => { if (ev.target === fondo) fondo.remove(); } });
    const elegir = (g) => {
      const enUso = new Set(A.ejercicios.map((e) => e.id));
      const lista = candidatos([g], false, nivel).filter((e) => !enUso.has(e.id));
      const libres = lista.length ? lista : EJERCICIOS.filter((e) => e.grupo === g && !enUso.has(e.id));
      if (!libres.length) { avisar("Ya tienes todos los de " + GRUPOS[g].toLowerCase() + "."); return; }
      const ej = libres[((numeroSemana(hoy()) % libres.length) + libres.length) % libres.length];
      const o = objetivo(ej, false, nivel);
      A.ejercicios.push(nuevoEjercicioEnCurso({ id: ej.id, grande: false, objetivo: { series: o.series, reps: o.reps, medida: o.medida }, descanso: o.descanso }));
      guardar();
      fondo.remove();
      repintarPantalla();
      avisar("Añadido al final: " + ej.nombre);
    };
    anadir(fondo, h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": "Añadir un músculo" },
      h("h2", { text: "Añadir un músculo" }),
      h("p", { class: "nota", text: "Se añade 1 ejercicio al final." }),
      h("div", { class: "cuadricula-musculos" }, Object.keys(GRUPOS).map((g) =>
        h("button", { class: "boton-musculo", type: "button", onclick: () => elegir(g) }, GRUPOS[g]))),
      h("button", { class: "boton texto ancho", type: "button", onclick: () => fondo.remove() }, "Cancelar")));
    document.body.append(fondo);
  }

  // ---------- BIENVENIDA: una pregunta por pantalla ----------
  function abrirBienvenida() {
    const b = ajustesPorDefecto();
    let paso = 0;
    const elegidos = () => Object.keys(b.dias).map(Number);
    const rehacer = () => { if (b.plan !== "manual") b.dias = diasDelPlan(b.plan, elegidos()); };
    const TOTAL = 5;
    const ir = (n) => { paso = n; repintarPantalla(); };
    const opcionGrande = (activo, titulo, frase, al) => h("button", { class: "opcion grande" + (activo ? " activo" : ""), type: "button", "aria-pressed": activo ? "true" : "false", onclick: al },
      h("span", { class: "opcion-titulo", text: titulo }), frase ? h("span", { class: "opcion-frase", text: frase }) : null);
    const COMO = [
      ["gluteo", "Glúteo prioritario", "Glúteo 3 días, siempre primero."],
      ["ppl", "Empuje, tirón y pierna", "Pecho-hombro-tríceps / espalda-bíceps / pierna."],
      ["torso-pierna", "Torso y pierna", "Un día torso, otro pierna."],
      ["completo", "Cuerpo completo", "Todo el cuerpo cada día."],
      ["manual", "Elijo yo los músculos", "Tú decides qué toca cada día."]
    ];
    const pasos = [
      // 1. Días
      () => [
        h("h1", { class: "pregunta", text: "¿Qué días entrenas?" }),
        h("div", { class: "semana-botones grande", role: "group", "aria-label": "Días de entreno" }, ORDEN_SEMANA.map((d) =>
          h("button", { class: "dia-boton" + (b.dias[d] ? " activo" : ""), type: "button", "aria-pressed": b.dias[d] ? "true" : "false", "aria-label": mayus(DIAS_LARGO[d]), onclick: () => {
            if (b.dias[d]) delete b.dias[d]; else b.dias[d] = "gluteo-pierna";
            rehacer(); repintarPantalla();
          } }, CORTO[d]))),
        h("p", { class: "nota", text: "Lo mínimo recomendado: 2 días." }),
        avisoSalud()],
      // 2. Cómo entrenas
      () => [
        h("h1", { class: "pregunta", text: "¿Cómo sueles entrenar?" }),
        h("div", { class: "opciones", role: "group", "aria-label": "Cómo entrenas" }, COMO.map(([k, t, f]) =>
          opcionGrande(b.plan === k, t, f, () => {
            b.plan = k;
            if (k === "manual") b.dias = diasDelPlan("gluteo", elegidos()); else rehacer();
            repintarPantalla();
          })))],
      // 3. Qué toca cada día
      () => [
        h("h1", { class: "pregunta", text: "¿Qué toca cada día?" }),
        b.plan === "manual" ? h("p", { class: "nota", text: "En cada día, elige «Elegir músculos…» o un día ya hecho." }) : h("p", { class: "nota", text: PLANES[b.plan].nombre }),
        filasSemana(b, false)],
      // 4. Tiempo
      () => [
        h("h1", { class: "pregunta", text: "¿Cuánto tiempo por sesión?" }),
        h("div", { class: "opciones", role: "group", "aria-label": "Tiempo por sesión" }, [45, 60, 90].map((m) =>
          opcionGrande(b.minutos === m, m + " min", CUANTOS[m] + " ejercicios", () => { b.minutos = m; repintarPantalla(); })))],
      // 5. Nivel
      () => [
        h("h1", { class: "pregunta", text: "¿Cuál es tu nivel?" }),
        h("div", { class: "opciones", role: "group", "aria-label": "Nivel" }, Object.entries(NIVELES).map(([k, x]) =>
          opcionGrande(b.nivel === k, x.nombre, x.frase, () => { b.nivel = k; repintarPantalla(); })))]
    ];
    const siguiente = () => {
      if (paso === 0 && !elegidos().length) { avisar("Elige al menos un día."); return; }
      if (paso < TOTAL - 1) { ir(paso + 1); return; }
      P.ajustes = b;
      guardar();
      pilaPantallas.length = 0;
      repintarPantalla();
      irA("hoy");
    };
    const textoBoton = () => (paso === TOTAL - 1 ? "Empezar" : paso === 2 ? "Me vale así" : "Siguiente");
    pilaPantallas.length = 0;
    abrirPantalla(() => h("div", { class: "pagina bienvenida-paso" },
      h("div", { class: "pasos-puntos", role: "img", "aria-label": "Paso " + (paso + 1) + " de " + TOTAL },
        Array.from({ length: TOTAL }, (_, k) => h("span", { class: "punto" + (k === paso ? " actual" : k < paso ? " hecho" : "") }))),
      h("div", { class: "paso-cuerpo" }, pasos[paso]()),
      h("div", { class: "paso-pie" },
        paso > 0 ? h("button", { class: "boton secundario", type: "button", onclick: () => ir(paso - 1) }, icono("atras"), "Atrás") : null,
        h("button", { class: "boton primario grande", type: "button", onclick: siguiente }, textoBoton()))));
  }

  // ---------- AJUSTES (y primera vez) ----------
  function ajustesPorDefecto() {
    return { dias: { 1: "gluteo-pierna", 3: "gluteo-pierna", 5: "gluteo-pecho-hombros" }, minutos: 60, nivel: "principiante", plan: "gluteo", nombres: {} };
  }
  function abrirAjustes(primeraVez) {
    if (primeraVez) { abrirBienvenida(); return; }
    const borrador = JSON.parse(JSON.stringify(migrarAjustes(P.ajustes) || ajustesPorDefecto()));
    const elegidos = () => Object.keys(borrador.dias).map(Number);
    const rehacer = () => { if (borrador.plan !== "manual") borrador.dias = diasDelPlan(borrador.plan, elegidos()); };
    const tipoNuevo = () => {
      const usados = Object.values(borrador.dias);
      if (usados.filter((t) => t === "gluteo-pierna").length < 2) return "gluteo-pierna";
      if (!usados.includes("gluteo-pecho-hombros")) return "gluteo-pecho-hombros";
      return "superior";
    };
    const pintar = () => {
      const n = elegidos().length;
      const nv = NIVELES[borrador.nivel];
      const rec = planRecomendado(n);
      let notaDias = "Para tu nivel se recomiendan de " + nv.dias[0] + " a " + nv.dias[1] + " días a la semana.";
      if (n === 1) notaDias += " Con 1 día se queda corto: lo mínimo recomendado son 2 días a la semana.";
      else if (n && (n < nv.dias[0] || n > nv.dias[1])) notaDias += " Con " + n + " también vale: con las mismas series a la semana, entrenar más o menos días da un crecimiento parecido.";
      return h("div", { class: "pagina ajustes" },
        primeraVez
          ? h("header", { class: "bienvenida" },
            h("p", { class: "emoji", "aria-hidden": "true", text: "🏋️" }),
            h("h1", { text: "Tu plan de gimnasio" }),
            h("p", { class: "detalle", text: "Unas preguntas rápidas. Puedes cambiarlas cuando quieras en Ajustes." }))
          : cabeceraPantalla("Ajustes"),
        primeraVez ? avisoSalud() : null,
        h("section", { class: "tarjeta" },
          h("h2", { text: "¿Cuál es tu nivel?" }),
          h("div", { class: "opciones", role: "group", "aria-label": "Nivel" }, Object.entries(NIVELES).map(([k, x]) =>
            h("button", { class: "opcion" + (borrador.nivel === k ? " activo" : ""), type: "button", "aria-pressed": borrador.nivel === k ? "true" : "false", onclick: () => { borrador.nivel = k; repintarPantalla(); } },
              h("span", { class: "opcion-titulo", text: x.nombre }),
              h("span", { class: "opcion-frase", text: x.frase })))),
          h("p", { class: "nota", text: "El nivel cambia los días recomendados y los ejercicios que salen: a quien empieza no le salen primero los más técnicos." })),
        h("section", { class: "tarjeta" },
          h("h2", { text: "¿Qué días entrenas?" }),
          h("div", { class: "semana-botones", role: "group", "aria-label": "Días de entreno" }, ORDEN_SEMANA.map((d) =>
            h("button", { class: "dia-boton" + (borrador.dias[d] ? " activo" : ""), type: "button", "aria-pressed": borrador.dias[d] ? "true" : "false", "aria-label": mayus(DIAS_LARGO[d]), onclick: () => {
              if (borrador.dias[d]) delete borrador.dias[d]; else borrador.dias[d] = tipoNuevo();
              rehacer();
              repintarPantalla();
            } }, CORTO[d]))),
          h("p", { class: "nota", text: notaDias }),
          fuente("acsm2009", "acsm2026")),
        h("section", { class: "tarjeta" },
          h("h2", { text: "¿Qué plan sigues?" }),
          h("div", { class: "opciones", role: "group", "aria-label": "Plan" }, Object.entries(PLANES).map(([k, x]) =>
            h("button", { class: "opcion" + (borrador.plan === k ? " activo" : ""), type: "button", "aria-pressed": borrador.plan === k ? "true" : "false", onclick: () => { borrador.plan = k; rehacer(); repintarPantalla(); } },
              h("span", { class: "opcion-titulo" }, x.nombre,
                k === "gluteo" ? h("span", { class: "insignia", text: "Por defecto" }) : null,
                n && k === rec ? h("span", { class: "insignia rec", text: "Recomendado para " + n + (n === 1 ? " día" : " días") }) : null),
              h("span", { class: "opcion-frase", text: x.frase }))))),
        h("section", { class: "tarjeta" },
          h("h2", { text: "Tu semana" }),
          filasSemana(borrador, true)),
        h("section", { class: "tarjeta" },
          h("h2", { text: "¿Cuánto tiempo tienes por sesión?" }),
          h("div", { class: "segmentos", role: "group", "aria-label": "Tiempo por sesión" }, [45, 60, 90].map((m) =>
            h("button", { class: "segmento" + (borrador.minutos === m ? " activo" : ""), type: "button", "aria-pressed": borrador.minutos === m ? "true" : "false", onclick: () => { borrador.minutos = m; repintarPantalla(); } }, m + " min")))),
        n ? h("details", { class: "plegable" }, h("summary", { text: "Series por semana" }), tablaSeries(borrador)) : null,
        h("details", { class: "plegable" },
          h("summary", { text: "Cómo está hecho el plan" }),
          h("ul", { class: "pasos" },
            h("li", { text: "Primero los ejercicios grandes y lo prioritario; después los de aislamiento." }),
            h("li", { text: "3 series por ejercicio, de 8 a 12 repeticiones. Si empiezas, usa un peso que te deje hacer de 8 a 12." }),
            h("li", { text: "No hace falta llegar al fallo: basta con terminar cada serie con 0 a 3 repeticiones de reserva." }),
            h("li", { text: "Sube poco a poco el peso, las repeticiones o las series." }),
            h("li", { text: "Máquinas o pesos libres: no hay un ganador claro. Usa lo que te vaya mejor." })),
          h("p", { class: "nota", text: "Los tiempos de descanso entre series son una pauta práctica de la app; no salen de estas fuentes." }),
          fuente("acsm2026", "acsm2009")),
        h("button", { class: "boton primario grande ancho", type: "button", onclick: () => {
          if (!n) { avisar("Elige al menos un día de entreno."); return; }
          P.ajustes = borrador;
          guardar();
          pilaPantallas.length = 0;
          repintarPantalla();
          irA("hoy");
          if (!primeraVez) avisar("Ajustes guardados.");
        } }, primeraVez ? "Empezar" : "Guardar"));
    };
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
      const clase = ["celda", hechos.length ? "entrenado" : plan ? "planeado" : "", tipo ? claseTipo(tipo) : "", f === t ? "hoy" : "", f === diaElegido ? "elegido" : ""].filter(Boolean).join(" ");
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
        h("p", { class: "sobretitulo " + claseTipo(e.tipo), text: nombreTipo(e.tipo) + " · " + duracion(e) }),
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
      P.ajustes ? tarjetaMapaSemana(P.ajustes) : null,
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
    const mejor = Math.max(...puntos.map((p) => p.kg));
    return graficaLinea(puntos, "Peso más alto por día",
      puntos.length + (puntos.length === 1 ? " día" : " días") + " · último: " + kg(puntos[puntos.length - 1].kg) + " kg · mejor: " + kg(mejor) + " kg");
  }
  function graficaLinea(puntos, titulo, pie) {
    const W = 320, H = 170, iz = 40, de = 12, ar = 14, ab = 28;
    const min = Math.min(...puntos.map((p) => p.kg)), max = Math.max(...puntos.map((p) => p.kg));
    const lo = Math.max(0, Math.floor((min - (max - min || 5) * 0.2))), hi = Math.ceil(max + (max - min || 5) * 0.2);
    const xs = (k) => iz + (puntos.length === 1 ? (W - iz - de) / 2 : (k * (W - iz - de)) / (puntos.length - 1));
    const ys = (v) => ar + (H - ar - ab) * (1 - (v - lo) / (hi - lo || 1));
    const linea = puntos.map((p, k) => (k ? "L" : "M") + xs(k).toFixed(1) + " " + ys(p.kg).toFixed(1)).join(" ");
    const corta = (f) => { const d = aFecha(f); return d.getDate() + "/" + (d.getMonth() + 1); };
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${titulo}, de ${kg(puntos[0].kg)} a ${kg(puntos[puntos.length - 1].kg)} kg">
      <line class="eje" x1="${iz}" y1="${ys(hi)}" x2="${W - de}" y2="${ys(hi)}"/>
      <line class="eje" x1="${iz}" y1="${ys(lo)}" x2="${W - de}" y2="${ys(lo)}"/>
      <text class="etq" x="${iz - 6}" y="${ys(hi) + 4}" text-anchor="end">${hi}</text>
      <text class="etq" x="${iz - 6}" y="${ys(lo) + 4}" text-anchor="end">${lo}</text>
      <path class="linea" d="${linea}"/>
      ${puntos.map((p, k) => `<circle class="punto-g" cx="${xs(k).toFixed(1)}" cy="${ys(p.kg).toFixed(1)}" r="4"/>`).join("")}
      <text class="etq" x="${xs(0)}" y="${H - 8}" text-anchor="${puntos.length === 1 ? "middle" : "start"}">${corta(puntos[0].fecha)}</text>
      ${puntos.length > 1 ? `<text class="etq" x="${xs(puntos.length - 1)}" y="${H - 8}" text-anchor="end">${corta(puntos[puntos.length - 1].fecha)}</text>` : ""}
    </svg>`;
    return h("div", { class: "grafica" }, h("div", { svg }), h("p", { class: "nota", text: pie }));
  }
  function copiarProgreso() {
    const texto = JSON.stringify({ app: "gimnasio", version: 1, ajustes: P.ajustes, entrenos: P.entrenos, actual: P.actual, nutricion: P.nutricion });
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
      return progresoValido(d) ? normalizar(d) : null;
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

  // =====================================================================
  // ---------- NUTRICIÓN ----------
  // Todas las cifras salen de las fuentes citadas en cada tarjeta.
  // Dos cifras son pautas de uso común que no están en esas fuentes y se dicen en la app:
  // los factores de actividad y las 7.700 kcal por kilo de grasa.
  // =====================================================================
  // Datos guardados: se limpian al cargar para que nada raro rompa la app
  function nutricionValida(n) {
    if (!n || typeof n !== "object") return null;
    const num = (v, a, b) => (typeof v === "number" && Number.isFinite(v) && v >= a && v <= b ? v : null);
    const d = n.datos && typeof n.datos === "object" ? n.datos : null;
    let datos = null;
    if (d) {
      datos = {
        edad: num(d.edad, 10, 100), sexo: d.sexo === "mujer" ? "mujer" : d.sexo === "hombre" ? "hombre" : null,
        altura: num(d.altura, 120, 230), peso: num(d.peso, 30, 300),
        actividad: [1, 2, 3, 4, 5].includes(d.actividad) ? d.actividad : null, grasa: num(d.grasa, 3, 60)
      };
      if (datos.edad === null || !datos.sexo || datos.altura === null || datos.peso === null || datos.actividad === null) datos = null;
    }
    return {
      datos,
      objetivo: ["mantenimiento", "volumen", "definicion"].includes(n.objetivo) ? n.objetivo : "mantenimiento",
      ritmo: [0.5, 0.75, 1].includes(n.ritmo) ? n.ritmo : 0.5,
      superavit: [10, 15, 20].includes(n.superavit) ? n.superavit : 10,
      ajusteKcal: num(n.ajusteKcal, -1000, 1000) || 0,
      pesos: (Array.isArray(n.pesos) ? n.pesos : []).filter((x) => x && esFecha(x.fecha) && num(x.kg, 30, 300) !== null)
        .sort((x, y) => (x.fecha < y.fecha ? -1 : 1)),
      revisado: esFecha(n.revisado) ? n.revisado : null
    };
  }
  const nutri = () => { if (!P.nutricion) P.nutricion = nutricionValida({}); return P.nutricion; };

  const ACTIVIDAD = {
    1: [1.2, "Poca o ninguna (trabajo sentado, sin deporte)"],
    2: [1.375, "Ligera (ejercicio 1 a 3 días por semana)"],
    3: [1.55, "Moderada (ejercicio 3 a 5 días por semana)"],
    4: [1.725, "Alta (ejercicio 6 o 7 días por semana)"],
    5: [1.9, "Muy alta (trabajo físico duro y entreno diario)"]
  };
  const OBJETIVOS = {
    mantenimiento: ["Mantenimiento", "Mantener el peso mientras entrenas."],
    volumen: ["Volumen", "Ganar músculo comiendo algo por encima de tu gasto."],
    definicion: ["Definición", "Perder grasa sin perder músculo, poco a poco."]
  };
  const KCAL_KG = 7700; // kcal aproximadas por kilo de grasa (pauta común, no está en las fuentes)
  const redondea = (n, a = 10) => Math.round(n / a) * a;
  const num1 = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
  const pct = (n) => String(n).replace(".", ",");
  const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  // El cálculo, paso a paso
  function calcularNutricion(n, nivel) {
    const d = n.datos;
    if (!d) return null;
    if (d.edad < 18) return { menor: true };
    const avanzado = (NIVEL_ANTIGUO[nivel] || nivel) === "avanzado";
    const constante = d.sexo === "hombre" ? 5 : -161;
    const tmb = 10 * d.peso + 6.25 * d.altura - 5 * d.edad + constante; // Mifflin-St Jeor
    const factor = ACTIVIDAD[d.actividad][0];
    const gasto = tmb * factor;
    const r = { menor: false, tmb, factor, gasto, objetivo: n.objetivo, pasos: [] };
    r.pasos.push("Gasto en reposo (fórmula de Mifflin-St Jeor): 10 × " + num1(d.peso) + " kg + 6,25 × " + num1(d.altura) + " cm − 5 × " + d.edad + " años " + (constante > 0 ? "+ 5" : "− 161") + " = " + miles(tmb) + " kcal.");
    r.pasos.push("Con tu actividad: " + miles(tmb) + " × " + String(factor).replace(".", ",") + " = " + miles(gasto) + " kcal al día para mantener el peso.");
    let kcal = gasto;
    if (n.objetivo === "volumen") {
      kcal = gasto * (1 + n.superavit / 100);
      r.ritmo = avanzado ? [0, 0.25] : [0.25, 0.5];
      r.pasos.push("Volumen: + " + n.superavit + " % = " + miles(kcal) + " kcal.");
    } else if (n.objetivo === "definicion") {
      const deficit = (d.peso * n.ritmo / 100) * KCAL_KG / 7;
      kcal = gasto - deficit;
      r.ritmo = [n.ritmo, n.ritmo];
      r.deficit = deficit;
      r.pasos.push("Definición al " + pct(n.ritmo) + " % por semana: " + kg(d.peso * n.ritmo / 100) + " kg × 7.700 kcal ÷ 7 días = " + miles(deficit) + " kcal menos al día → " + miles(kcal) + " kcal.");
    }
    if (n.ajusteKcal) {
      kcal += n.ajusteKcal;
      r.pasos.push("Ajuste por tu seguimiento: " + (n.ajusteKcal > 0 ? "+ " : "− ") + Math.abs(n.ajusteKcal) + " kcal → " + miles(kcal) + " kcal.");
    }
    r.limitado = false;
    if (kcal < tmb) {
      kcal = tmb;
      r.limitado = true;
      r.pasos.push("Nunca por debajo de tu gasto en reposo: se queda en " + miles(tmb) + " kcal.");
    }
    r.kcal = Math.max(redondea(kcal), Math.ceil(tmb / 10) * 10);
    // Proteína: 1,6–2,2 g/kg; en definición, si sabes tu % de grasa, 2,3–3,1 g/kg de masa magra
    if (n.objetivo === "definicion" && d.grasa) {
      const magra = d.peso * (1 - d.grasa / 100);
      r.prot = [2.3 * magra, 3.1 * magra];
      r.protTexto = "2,3 a 3,1 g por kilo de masa magra (" + num1(magra) + " kg)";
    } else {
      r.prot = [1.6 * d.peso, 2.2 * d.peso];
      r.protTexto = "1,6 a 2,2 g por kilo de peso";
    }
    r.grasa = [0.15 * r.kcal / 9, 0.30 * r.kcal / 9];
    r.carbos = [Math.max(0, (r.kcal - r.prot[1] * 4 - r.grasa[1] * 9) / 4), Math.max(0, (r.kcal - r.prot[0] * 4 - r.grasa[0] * 9) / 4)];
    r.porComida = Math.min(40, Math.max(20, Math.round(0.25 * d.peso)));
    r.kgSemana = r.ritmo ? [d.peso * r.ritmo[0] / 100, d.peso * r.ritmo[1] / 100] : null;
    return r;
  }

  // Medias semanales (de lunes a domingo)
  function mediasSemanales(pesos) {
    const g = new Map();
    for (const x of pesos) {
      const l = lunesDe(x.fecha);
      if (!g.has(l)) g.set(l, []);
      g.get(l).push(x.kg);
    }
    return [...g.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([fecha, v]) => ({ fecha, kg: v.reduce((s, k) => s + k, 0) / v.length, n: v.length }));
  }
  // Cada 2 semanas: compara la media de la última semana con la de 2 semanas antes
  function revision(n, nivel) {
    const medias = mediasSemanales(n.pesos);
    if (!medias.length) return null;
    const ult = medias[medias.length - 1];
    const antes = medias.find((m) => m.fecha === sumarDias(ult.fecha, -14));
    if (!antes) return { falta: true, ult };
    if (n.revisado && ult.fecha < sumarDias(n.revisado, 14)) return { esperar: sumarDias(n.revisado, 14), ult };
    const cambio = ((ult.kg - antes.kg) / antes.kg) * 100 / 2; // % por semana
    const r = { ult, antes, cambio, propuesta: 0, texto: "" };
    const c = calcularNutricion(n, nivel);
    if (n.objetivo === "volumen") {
      const [lo, hi] = c.ritmo;
      if (cambio < lo) { r.propuesta = 1; r.texto = "Subes más despacio de lo previsto (" + num1(lo) + " a " + num1(hi) + " % por semana). Puedes subir un poco las calorías."; }
      else if (cambio > hi) { r.propuesta = -1; r.texto = "Subes más rápido de lo previsto. Subir más deprisa suele añadir sobre todo grasa, así que conviene bajar un poco las calorías."; }
      else r.texto = "Vas al ritmo previsto. No hace falta cambiar nada.";
    } else if (n.objetivo === "definicion") {
      const baja = -cambio;
      if (baja < 0.5) {
        if (c.limitado || c.kcal - 100 < c.tmb) r.texto = "Bajas más despacio de lo previsto, pero ya estás en tu gasto en reposo y la app no baja de ahí. Ten paciencia o consulta con un dietista-nutricionista.";
        else { r.propuesta = -1; r.texto = "Bajas más despacio de lo previsto (0,5 a 1 % por semana). Puedes bajar un poco las calorías."; }
      } else if (baja > 1) { r.propuesta = 1; r.texto = "Bajas más rápido de lo recomendado (más del 1 % por semana). Sube un poco las calorías para proteger tu músculo."; }
      else r.texto = "Vas al ritmo previsto. No hace falta cambiar nada.";
    } else {
      r.texto = "Tu peso ha cambiado un " + num1(cambio) + " % por semana.";
    }
    return r;
  }

  let pestanaNutri = "objetivo";
  let editandoDatos = false;
  function pintarNutricion() {
    const v = $("#vista-nutricion");
    const n = nutri();
    const nivel = P.ajustes ? P.ajustes.nivel : "principiante";
    const c = calcularNutricion(n, nivel);
    const pest = h("div", { class: "segmentos pestanas", role: "group", "aria-label": "Apartados de nutrición" },
      [["objetivo", "Objetivo"], ["seguimiento", "Seguimiento"], ["guia", "Guía"]].map(([k, t]) =>
        h("button", { class: "segmento" + (pestanaNutri === k ? " activo" : ""), type: "button", "aria-pressed": pestanaNutri === k ? "true" : "false", onclick: () => { pestanaNutri = k; pintarNutricion(); } }, t)));
    let cuerpo;
    if (pestanaNutri === "guia") cuerpo = guiaNutricion();
    else if (!n.datos || editandoDatos) cuerpo = formularioDatos(n);
    else if (c.menor) cuerpo = tarjetaMenor();
    else if (pestanaNutri === "objetivo") cuerpo = vistaObjetivo(n, c, nivel);
    else cuerpo = vistaSeguimiento(n, nivel);
    poner(v,
      h("header", { class: "cabecera" }, h("h1", { text: "Nutrición" })),
      avisoSalud(),
      pest,
      cuerpo,
      pestanaNutri === "guia" ? null : tarjetaApoyo());
  }

  function formularioDatos(n) {
    const d = n.datos || {};
    const campo = (etq, valor, modo, ayuda) => {
      const i = h("input", { class: "campo campo-dato", type: "text", inputmode: modo, autocomplete: "off", value: valor === null || valor === undefined ? "" : String(valor).replace(".", ","), "aria-label": etq });
      return [i, h("label", { class: "dato" }, h("span", { class: "dato-nombre", text: etq }), ayuda ? h("span", { class: "fila-detalle", text: ayuda }) : null, i)];
    };
    let sexo = d.sexo || null;
    const [iEdad, lEdad] = campo("Edad (años)", d.edad, "numeric");
    const [iAlt, lAlt] = campo("Altura (cm)", d.altura, "decimal");
    const [iPeso, lPeso] = campo("Peso (kg)", d.peso, "decimal");
    const [iGrasa, lGrasa] = campo("Grasa corporal (%) · opcional", d.grasa, "decimal", "Solo si la conoces. Afina la proteína en definición.");
    const selAct = h("select", { class: "campo selector", "aria-label": "Actividad" },
      h("option", { value: "" }, "Elige tu actividad"),
      Object.entries(ACTIVIDAD).map(([k, x]) => h("option", { value: k, selected: d.actividad === Number(k) }, x[1])));
    const botonesSexo = h("div", { class: "segmentos", role: "group", "aria-label": "Sexo" });
    const pintarSexo = () => poner(botonesSexo, [["hombre", "Hombre"], ["mujer", "Mujer"]].map(([k, t]) =>
      h("button", { class: "segmento" + (sexo === k ? " activo" : ""), type: "button", "aria-pressed": sexo === k ? "true" : "false", onclick: () => { sexo = k; pintarSexo(); } }, t)));
    pintarSexo();
    const guardarDatos = () => {
      const edad = leerNumero(iEdad.value), altura = leerNumero(iAlt.value), peso = leerNumero(iPeso.value);
      const grasa = iGrasa.value.trim() ? leerNumero(iGrasa.value) : null;
      if (!edad || edad < 10 || edad > 100) { avisar("Escribe tu edad en años."); return; }
      if (!sexo) { avisar("Elige el sexo: la fórmula cambia un poco."); return; }
      if (!altura || altura < 120 || altura > 230) { avisar("Escribe tu altura en centímetros (por ejemplo, 165)."); return; }
      if (!peso || peso < 30 || peso > 300) { avisar("Escribe tu peso en kilos (por ejemplo, 62,5)."); return; }
      if (!selAct.value) { avisar("Elige tu actividad."); return; }
      if (iGrasa.value.trim() && (grasa === null || grasa < 3 || grasa > 60)) { avisar("El % de grasa debe estar entre 3 y 60, o déjalo vacío."); return; }
      const nu = nutri();
      nu.datos = { edad: Math.round(edad), sexo, altura, peso, actividad: Number(selAct.value), grasa };
      nu.ajusteKcal = 0;
      editandoDatos = false;
      guardar();
      pintarNutricion();
      avisar("Datos guardados en este móvil.");
    };
    return h("section", { class: "tarjeta" },
      h("h2", { text: "Tus datos" }),
      h("p", { class: "nota", text: "Se guardan solo en este móvil. Sirven para estimar tus calorías." }),
      h("div", { class: "formulario" },
        lEdad,
        h("div", { class: "dato" }, h("span", { class: "dato-nombre", text: "Sexo" }), botonesSexo),
        lAlt, lPeso,
        h("label", { class: "dato" }, h("span", { class: "dato-nombre", text: "Actividad" }), selAct),
        lGrasa),
      h("button", { class: "boton primario ancho", type: "button", onclick: guardarDatos }, "Guardar mis datos"),
      n.datos ? h("button", { class: "boton texto ancho", type: "button", onclick: () => { editandoDatos = false; pintarNutricion(); } }, "Cancelar") : null);
  }

  function tarjetaMenor() {
    return h("section", { class: "tarjeta menor" },
      h("h2", { text: "Para menores de 18 años" }),
      h("p", { text: "Como tienes menos de 18 años, la app no calcula calorías ni propone dietas: tu cuerpo aún está creciendo y necesita otra valoración." }),
      h("ul", { class: "pasos" },
        h("li", { text: "Come variado y suficiente, con alimentos con proteína repartidos en tus comidas." }),
        h("li", { text: "Aprende bien la técnica de los ejercicios antes de subir peso." }),
        h("li", { text: "Si quieres cambiar tu alimentación o tu peso, habla antes con tu médico o un dietista-nutricionista." })),
      h("button", { class: "boton secundario ancho", type: "button", onclick: () => { editandoDatos = true; pintarNutricion(); } }, "Cambiar mis datos"));
  }

  function vistaObjetivo(n, c, nivel) {
    const d = n.datos;
    const elegir = (campo, valor) => { n[campo] = valor; n.ajusteKcal = 0; n.revisado = null; guardar(); pintarNutricion(); };
    const avanzado = (NIVEL_ANTIGUO[nivel] || nivel) === "avanzado";
    let ritmo = null;
    if (n.objetivo === "definicion") {
      ritmo = h("section", { class: "bloque" },
        h("h2", { text: "¿A qué ritmo?" }),
        h("div", { class: "segmentos", role: "group", "aria-label": "Ritmo de pérdida" }, [0.5, 0.75, 1].map((x) =>
          h("button", { class: "segmento" + (n.ritmo === x ? " activo" : ""), type: "button", "aria-pressed": n.ritmo === x ? "true" : "false", onclick: () => elegir("ritmo", x) }, pct(x) + " %"))),
        h("p", { class: "nota", text: "Más despacio protege mejor el músculo. Máximo: 1 %." }),
        h("button", { class: "boton texto", type: "button", onclick: () => modal("¿Y más rápido?",
          h("p", { text: "La app no propone perder más del 1 % de tu peso por semana. Perder más deprisa hace más fácil perder músculo, y lo que buscamos es perder grasa y conservarlo." }),
          h("p", { text: "Tampoco baja nunca de lo que tu cuerpo gasta en reposo. Ir despacio también funciona, y es más fácil de mantener." }),
          fuente("helms2014")) }, "¿Y si quiero ir más rápido?"),
        fuente("helms2014"));
    } else if (n.objetivo === "volumen") {
      ritmo = h("section", { class: "bloque" },
        h("h2", { text: "¿Cuánto más que tu gasto?" }),
        h("div", { class: "segmentos", role: "group", "aria-label": "Superávit" }, [10, 15, 20].map((x) =>
          h("button", { class: "segmento" + (n.superavit === x ? " activo" : ""), type: "button", "aria-pressed": n.superavit === x ? "true" : "false", onclick: () => elegir("superavit", x) }, "+" + x + " %"))),
        h("p", { class: "nota", text: avanzado ? "Avanzado: mejor +10 % y subir como mucho un 0,25 % por semana." : "Empieza por +10 %." }),
        h("button", { class: "boton texto", type: "button", onclick: () => modal("¿Y más rápido?",
          h("p", { text: "Subir de peso más deprisa no da más músculo: lo que se gana de más suele ser sobre todo grasa. Por eso la app no pasa de +20 %." }),
          fuente("helms2023", "iraki2019")) }, "¿Y si quiero subir más rápido?"),
        fuente("iraki2019", "helms2023"));
    }
    const macro = (nombre, rango, extra) => h("li", {},
      h("span", { class: "fila-nombre", text: nombre }),
      h("span", { class: "macro-cifra", text: Math.round(rango[0]) + "–" + Math.round(rango[1]) + " g" }),
      extra ? h("span", { class: "fila-detalle", text: extra }) : null);
    const ritmoTexto = c.kgSemana && n.objetivo === "volumen" ? "+" + (c.ritmo[0] ? num1(c.kgSemana[0]) + "–" : "hasta ") + num1(c.kgSemana[1]) + " kg por semana"
      : c.kgSemana && n.objetivo === "definicion" ? "−" + kg(c.kgSemana[0]) + " kg por semana" : "Mantener el peso";
    return [
      h("section", { class: "resultado" },
        h("p", { class: "sobretitulo", text: OBJETIVOS[n.objetivo][0] + " · al día" }),
        h("p", { class: "kcal" }, h("strong", { text: miles(c.kcal) }), " kcal"),
        h("p", { class: "kcal-prot" }, h("strong", { text: Math.round(c.prot[0]) + "–" + Math.round(c.prot[1]) + " g" }), " de proteína"),
        h("p", { class: "detalle", text: ritmoTexto }),
        c.limitado ? h("p", { class: "aviso-suave", text: "No baja de lo que gasta tu cuerpo en reposo (" + miles(c.tmb) + " kcal): la app no baja de ahí. Irás más despacio, y está bien." }) : null,
        h("details", { class: "plegable" },
          h("summary", { text: "¿De dónde sale esto?" }),
          h("ul", { class: "lista-macros" },
            macro("Proteína", c.prot, c.protTexto),
            macro("Grasa", c.grasa, "15 a 30 % de las calorías"),
            macro("Carbohidratos", c.carbos, "el resto de las calorías")),
          h("p", { class: "nota", text: "Proteína: unos " + c.porComida + " g por comida (0,25 g por kilo, entre 20 y 40 g), en 3 a 6 comidas, cada 3 o 4 horas. Lo que más importa es el total del día." }),
          h("ol", { class: "pasos" }, c.pasos.map((p) => h("li", { text: p }))),
          h("p", { class: "nota", text: "Es una estimación: cada cuerpo es distinto. Por eso conviene apuntar tu peso y revisar cada 2 semanas." }),
          h("p", { class: "nota", text: "Los factores de actividad (de 1,2 a 1,9) y las 7.700 kcal por kilo son pautas de uso común; no salen de las fuentes citadas. La grasa del 15 al 30 % viene de un estudio sobre definición; en volumen y mantenimiento es una referencia." }),
          fuente("frankenfield2005", "issn2017", "morton2018", "helms2014"))),
      h("section", { class: "bloque" },
        h("h2", { text: "Tu objetivo" }),
        h("div", { class: "segmentos", role: "group", "aria-label": "Objetivo" }, Object.entries(OBJETIVOS).map(([k, x]) =>
          h("button", { class: "segmento" + (n.objetivo === k ? " activo" : ""), type: "button", "aria-pressed": n.objetivo === k ? "true" : "false", onclick: () => elegir("objetivo", k) }, x[0])))),
      ritmo,
      h("div", { class: "fila-datos" },
        h("p", { class: "nota", text: d.edad + " años · " + num1(d.altura) + " cm · " + num1(d.peso) + " kg" }),
        h("button", { class: "boton texto", type: "button", onclick: () => { editandoDatos = true; pintarNutricion(); } }, "Cambiar mis datos"))
    ];
  }

  function vistaSeguimiento(n, nivel) {
    const iPeso = h("input", { class: "campo", type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "kg", "aria-label": "Peso de hoy en kilos" });
    const iFecha = h("input", { class: "campo campo-fecha", type: "date", value: hoy(), max: hoy(), "aria-label": "Fecha" });
    const apuntar = () => {
      const k = leerNumero(iPeso.value);
      const f = esFecha(iFecha.value) && iFecha.value <= hoy() ? iFecha.value : hoy();
      if (!k || k < 30 || k > 300) { avisar("Escribe tu peso en kilos (por ejemplo, 62,5)."); return; }
      n.pesos = n.pesos.filter((x) => x.fecha !== f).concat({ fecha: f, kg: k }).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
      guardar();
      pintarNutricion();
      avisar("Peso apuntado.");
    };
    const medias = mediasSemanales(n.pesos);
    const rev = revision(n, nivel);
    let tarjetaRev = null;
    if (rev && rev.falta) tarjetaRev = h("p", { class: "nota", text: "Cuando tengas pesos de 3 semanas distintas, la app comparará tu media con la de 2 semanas antes." });
    else if (rev && rev.esperar) tarjetaRev = h("p", { class: "nota", text: "Próxima revisión: a partir de la semana del " + fechaBonita(rev.esperar) + "." });
    else if (rev) {
      const signo = rev.propuesta;
      const aplicar = (x) => { n.ajusteKcal = Math.max(-1000, Math.min(1000, n.ajusteKcal + x)); n.revisado = rev.ult.fecha; guardar(); pintarNutricion(); avisar("Calorías ajustadas."); };
      tarjetaRev = h("div", { class: "revision" },
        h("p", { class: "fila-nombre", text: "Revisión de 2 semanas" }),
        h("p", { text: "Media de la última semana: " + num1(rev.ult.kg) + " kg · hace 2 semanas: " + num1(rev.antes.kg) + " kg (" + (rev.cambio >= 0 ? "+" : "") + num1(rev.cambio) + " % por semana)." }),
        h("p", { text: rev.texto }),
        signo ? h("div", { class: "fila-botones" },
          [100, 200].map((x) => h("button", { class: "boton secundario", type: "button", onclick: () => aplicar(signo * x) }, (signo > 0 ? "+" : "−") + x + " kcal"))) : null,
        h("button", { class: "boton texto", type: "button", onclick: () => { n.revisado = rev.ult.fecha; guardar(); pintarNutricion(); } }, signo ? "Ahora no" : "Vale"),
        fuente(n.objetivo === "definicion" ? "helms2014" : "iraki2019", "helms2023"));
    }
    return [
      h("section", { class: "tarjeta" },
        h("h2", { text: "Apunta tu peso" }),
        h("p", { class: "nota", text: "Cuando quieras. Mejor siempre en las mismas condiciones, por ejemplo al levantarte. Lo que cuenta es la media de la semana, no el peso de un día." }),
        h("div", { class: "fila-peso" }, iFecha, iPeso),
        h("button", { class: "boton primario ancho", type: "button", onclick: apuntar }, "Apuntar")),
      medias.length ? h("section", { class: "tarjeta" },
        h("h2", { text: "Media de cada semana" }),
        graficaLinea(medias, "Media de peso por semana", medias.length + (medias.length === 1 ? " semana" : " semanas") + " · última media: " + num1(medias[medias.length - 1].kg) + " kg"),
        tarjetaRev) : null,
      n.pesos.length ? h("section", { class: "tarjeta" },
        h("h2", { text: "Últimos pesos" }),
        h("ul", { class: "lista-records" }, n.pesos.slice(-8).reverse().map((x) => h("li", {},
          h("span", { text: mayus(fechaBonita(x.fecha)) }),
          h("span", { class: "fila-borrar" }, h("strong", { text: num1(x.kg) + " kg" }),
            h("button", { class: "boton texto", type: "button", "aria-label": "Borrar el peso del " + fechaBonita(x.fecha), onclick: () => { n.pesos = n.pesos.filter((y) => y !== x); guardar(); pintarNutricion(); } }, "Borrar")))))) : null
    ];
  }

  function tarjetaApoyo() {
    return h("details", { class: "plegable apoyo" },
      h("summary", { text: "Si la comida o tu cuerpo te preocupan" }),
      h("p", { text: "Si comer te genera angustia, sientes culpa después de comer o no dejas de pensar en tu cuerpo, no tienes que resolverlo por tu cuenta." }),
      h("p", { text: "Habla con tu médico, un psicólogo o un dietista-nutricionista. Pedir ayuda es un paso valiente. En los deportes que cuidan el aspecto físico estas preocupaciones son más frecuentes, y un profesional puede ayudarte." }),
      fuente("helms2014"));
  }

  function guiaNutricion() {
    const tarjeta = (titulo, frase, contenido, ...fuentes) => h("details", { class: "tarjeta guia" },
      h("summary", {}, h("span", { class: "guia-titulo", text: titulo }), h("span", { class: "guia-frase", text: frase })),
      contenido, fuente(...fuentes));
    const lista = (...items) => h("ul", { class: "pasos" }, items.map((t) => h("li", { text: t })));
    return [
      tarjeta("Proteína", "De 1,6 a 2,2 g por kilo al día, repartida.", lista(
        "Entre 1,4 y 2,0 g por kilo de peso al día. La app recomienda de 1,6 a 2,2 g.",
        "Por encima de unos 1,6 g por kilo, de media, ya no se gana más músculo.",
        "En cada comida, de 20 a 40 g (unos 0,25 g por kilo), cada 3 o 4 horas."), "issn2017", "morton2018"),
      tarjeta("Alimentos con proteína", "Huevos, lácteos, carne, pescado y legumbres.", lista(
        "Huevos, leche, yogur y queso fresco.",
        "Pollo, pavo, carne magra y pescado.",
        "Legumbres (lentejas, garbanzos, alubias), tofu y soja."), "issn2017"),
      tarjeta("Volumen limpio", "Come algo más de lo que gastas y sube despacio.", lista(
        "Come de un 10 a un 20 % por encima de tu gasto.",
        "Lo esperado es subir de un 0,25 a un 0,5 % de tu peso por semana. Si llevas años entrenando, quédate en la parte baja o menos.",
        "Subir más deprisa añade sobre todo grasa.",
        "¿Cuánto dura? Las fuentes no fijan una duración: revisa tu peso cada 2 semanas y decide con calma."), "iraki2019", "helms2023"),
      tarjeta("Definición", "Come algo menos y baja como mucho un 1 % a la semana.", lista(
        "Pierde de un 0,5 a un 1 % de tu peso por semana. Más despacio protege mejor el músculo. La app no pasa del 1 %.",
        "Proteína más alta: de 2,3 a 3,1 g por kilo de masa magra.",
        "Grasa: del 15 al 30 % de las calorías; el resto, carbohidratos.",
        "¿Cuánto dura? Las fuentes no fijan una duración: depende de dónde empiezas y de tu ritmo."), "helms2014"),
      tarjeta("Comidas y horarios", "Cuenta más el total del día que la hora.", lista(
        "De 3 a 6 comidas al día.",
        "La hora exacta importa poco: lo que más cuenta es el total del día."), "helms2014"),
      tarjeta("Suplementos", "La creatina es el que tiene más pruebas.", lista(
        "Creatina: el suplemento con más pruebas. Segura en personas sanas. De 3 a 5 g al día.",
        "La cafeína y la beta-alanina también tienen pruebas a su favor.",
        "La proteína en polvo es práctica, pero no obligatoria: puedes llegar con comida.",
        "La mayoría de los demás suplementos no tienen pruebas sólidas."), "creatina2017", "issn2017", "helms2014"),
      tarjeta("Mitos", "Lo que se oye y lo que dicen los estudios.", h("dl", { class: "mitos" },
        mito("«Hay que llegar al fallo en cada serie.»", "No hace falta: basta con quedarte a 0–3 repeticiones del fallo. (ACSM, 2026)"),
        mito("«Solo los pesos pesados hacen crecer.»", "Pesos ligeros y pesados funcionan si llegas cerca del fallo. (ACSM, 2026)"),
        mito("«Las máquinas no sirven, solo los pesos libres.»", "No hay un ganador claro. (ACSM, 2026)"),
        mito("«Hay que entrenar cada músculo muchos días.»", "Con las mismas series a la semana, más o menos días dan un crecimiento parecido. (ACSM, 2026)"),
        mito("«Cuanta más proteína, mejor.»", "Por encima de unos 1,6 g por kilo, de media, no se gana más. (Morton, 2018)"),
        mito("«Hay que comer cada 3 horas en punto.»", "Lo que más importa es el total del día. (Helms, 2014)"),
        mito("«Cuanto más rápido subo de peso, más músculo gano.»", "Subir más rápido añade sobre todo grasa. (Helms, 2023)"),
        mito("«Sin suplementos no hay resultados.»", "La proteína en polvo es práctica, no obligatoria. (Helms, 2014)"),
        mito("«Quitarse agua ayuda a verse más definido.»", "Deshidratarse es peligroso y la app no lo recomienda. (Helms, 2014)")),
      "acsm2026", "morton2018", "helms2014", "helms2023"),
      tarjetaApoyo()
    ];
  }
  const mito = (m, r) => [h("dt", { text: m }), h("dd", { text: r })];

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
  window.GymApp = { EJERCICIOS, EJ, TIPOS, GRUPOS, defTipo, tipoMusculos, nombreTipo, PLANES, planDelDia, diasDelPlan, planRecomendado, seriesSemana, migrarAjustes, calcularNutricion, mediasSemanales, revision, hoy, sumarDias, ultimaVez, textoUltimaVez, sugerencia, racha, leerCopia, progreso: () => P };
})();
