// =====================================================================
// ILUSTRACIONES propias (SVG), todas con el mismo estilo:
// formas sencillas con borde, un fondo suave y 6 colores.
// Los colores salen de estilos.css (clases az, am, ro, ve, cl, ma, ne),
// así que cambian solos en modo oscuro.
//
// palabras: id de la tarjeta → dibujo (viewBox 0 0 96 96)
// escenas:  id de la situación → dibujo (viewBox 0 0 320 160)
// =====================================================================
(function () {
  "use strict";

  // ---------- Piezas que se repiten en las escenas ----------
  const fondo = '<rect class="f0" width="320" height="160" rx="18"/><path d="M0 132 H320"/>';
  // Persona sencilla (sin cara): x = centro, c = color de la ropa
  const persona = (x, c, alto) => {
    const y = alto ? 0 : 6;
    return `<circle class="cl" cx="${x}" cy="${72 + y}" r="9"/>` +
      `<path class="${c}" d="M${x - 12} 132 V${96 + y} Q${x - 12} ${84 + y} ${x} ${84 + y} Q${x + 12} ${84 + y} ${x + 12} ${96 + y} V132 Z"/>`;
  };
  // Persona sentada detrás de una mesa (solo se ve de cintura para arriba)
  const sentada = (x, c) => `<circle class="cl" cx="${x}" cy="${70}" r="9"/>` +
    `<path class="${c}" d="M${x - 12} 100 V94 Q${x - 12} 82 ${x} 82 Q${x + 12} 82 ${x + 12} 94 V100 Z"/>`;
  const mesa = (x, w) => `<rect class="ma" x="${x}" y="96" width="${w}" height="8" rx="3"/>` +
    `<path d="M${x + 10} 104 V132 M${x + w - 10} 104 V132"/>`;
  const lampara = (x) => `<path d="M${x} 0 V16"/><path class="am" d="M${x - 14} 30 Q${x - 12} 16 ${x} 16 Q${x + 12} 16 ${x + 14} 30 Z"/>`;
  const ventana = (x, y, noche) => `<rect class="${noche ? "az" : "cl"}" x="${x}" y="${y}" width="56" height="44" rx="6"/>` +
    (noche
      ? `<path class="cl" d="M${x + 44} ${y + 8} a8 8 0 1 0 6 12 a6 6 0 1 1 -6 -12 Z"/>`
      : `<circle class="am" cx="${x + 40}" cy="${y + 16}" r="7"/>`) +
    `<path d="M${x + 28} ${y} V${y + 44} M${x} ${y + 22} H${x + 56}"/>`;
  const mostrador = (x, w) => `<rect class="ma" x="${x}" y="92" width="${w}" height="40" rx="3"/><path d="M${x - 4} 92 H${x + w + 4}"/>`;
  const botella = (x, c, base) => {
    const b = base || 56;
    return `<path class="${c}" d="M${x - 5} ${b} V${b - 12} Q${x - 5} ${b - 16} ${x - 2} ${b - 17} V${b - 24} H${x + 2} V${b - 17} Q${x + 5} ${b - 16} ${x + 5} ${b - 12} V${b} Z"/>`;
  };
  const camiseta = (x, y, c) => `<path class="${c}" d="M${x - 8} ${y} L${x - 18} ${y + 6} L${x - 14} ${y + 14} L${x - 10} ${y + 12} V${y + 34} H${x + 10} V${y + 12} L${x + 14} ${y + 14} L${x + 18} ${y + 6} L${x + 8} ${y} Q${x} ${y + 6} ${x - 8} ${y} Z"/>`;
  const vaso = (x, y, c) => `<path class="cl" d="M${x - 6} ${y} H${x + 6} L${x + 5} ${y + 14} H${x - 5} Z"/>` +
    (c ? `<path class="${c} sb" d="M${x - 5} ${y + 6} H${x + 5} L${x + 4.5} ${y + 12.5} H${x - 4.5} Z"/>` : "");
  const burbuja = (x, y, dentro) => `<path class="cl" d="M${x} ${y} H${x + 60} Q${x + 66} ${y} ${x + 66} ${y + 6} V${y + 34} Q${x + 66} ${y + 40} ${x + 60} ${y + 40} H${x + 18} L${x + 8} ${y + 50} V${y + 40} H${x} Q${x - 6} ${y + 40} ${x - 6} ${y + 34} V${y + 6} Q${x - 6} ${y} ${x} ${y} Z"/>` + dentro;
  const flecha = (d, cabeza) => `<path class="grueso" d="${d}"/><path class="grueso-az" d="${d}"/><path class="az" d="${cabeza}"/>`;
  const gotas = (lista) => '<path class="az sb" d="' + lista.map(([x, y]) => `M${x} ${y} l-3.5 7 a3.5 3.5 0 0 0 7 0 Z`).join(" ") + '"/>';
  const circulo = '<circle class="f0" cx="48" cy="48" r="44"/>';
  const escaleras = '<path class="ma" d="M16 80 H34 V66 H48 V52 H62 V38 H80 V80 Z"/>';

  const palabras = {
    // ----- Comida y bar -----
    "bread": `<path class="ma" d="M14 64 C14 40 28 28 48 28 C68 28 82 40 82 64 Q82 72 74 72 L22 72 Q14 72 14 64 Z"/>
<path class="am sb" d="M20 62 C20 42 32 34 48 34 C64 34 76 42 76 62 Z"/>
<path d="M14 64 C14 40 28 28 48 28 C68 28 82 40 82 64 Q82 72 74 72 L22 72 Q14 72 14 64 Z"/>
<path d="M32 42 l7 10 M45 38 l7 11 M58 40 l7 10"/>`,
    "cheese": `<path class="am" d="M14 52 L72 30 L82 52 Z"/><rect class="am" x="14" y="52" width="68" height="22" rx="3"/>
<circle class="ma sb" cx="30" cy="62" r="4"/><circle class="ma sb" cx="52" cy="66" r="3"/><circle class="ma sb" cx="67" cy="60" r="4"/><circle class="ma sb" cx="58" cy="45" r="3"/>`,
    "ham": `<path class="ro" d="M18 60 C10 42 28 20 50 24 C70 28 78 46 68 58 C60 68 38 74 18 60 Z"/>
<path class="linea-cl" d="M26 56 C22 42 34 30 50 31"/>
<path class="grueso" d="M64 58 L78 72"/><path class="grueso-cl" d="M64 58 L78 72"/><circle class="cl" cx="80" cy="74" r="5"/>`,
    "red wine": `<path class="ve" d="M18 44 Q18 36 24 33 V18 H32 V33 Q38 36 38 44 V80 H18 Z"/>
<rect class="cl" x="21" y="52" width="14" height="14" rx="2"/>
<path class="cl" d="M48 26 H76 Q78 52 62 58 Q46 52 48 26 Z"/>
<path class="ro sb" d="M49.5 38 H74.5 Q73 53 62 56 Q51 53 49.5 38 Z"/>
<path d="M48 26 H76 Q78 52 62 58 Q46 52 48 26 Z"/>
<path d="M62 58 V76 M52 78 H72"/>`,
    "bottle": `<rect class="ma" x="44" y="10" width="8" height="7" rx="2"/>
<path class="ve" d="M38 40 Q38 32 44 29 V17 H52 V29 Q58 32 58 40 V80 Q58 84 54 84 H42 Q38 84 38 80 Z"/>
<rect class="cl" x="41" y="50" width="14" height="18" rx="2"/>`,
    "glass": `<path class="cl" d="M30 22 H66 L62 80 Q62 82 60 82 H36 Q34 82 34 80 Z"/>
<path class="az sb" d="M31.6 44 H64.4 L61.6 79 H34.4 Z"/>
<path d="M30 22 H66 L62 80 Q62 82 60 82 H36 Q34 82 34 80 Z"/>`,
    "menu": `<rect class="ro" x="20" y="16" width="50" height="66" rx="5"/>
<rect class="cl" x="26" y="20" width="50" height="62" rx="4"/>
<rect class="am" x="34" y="28" width="34" height="8" rx="3"/>
<path class="fino" d="M34 46 H66 M34 54 H60 M34 62 H66 M34 70 H56"/>`,
    "an apple": `<path class="ro" d="M48 34 C40 26 20 28 20 50 C20 70 36 82 48 76 C60 82 76 70 76 50 C76 28 56 26 48 34 Z"/>
<path d="M48 34 V20"/><path class="ve" d="M50 26 Q60 14 70 20 Q60 30 50 26 Z"/>
<path class="linea-cl" d="M30 46 Q32 38 38 36"/>`,
    "dessert": `<path class="cl" d="M16 52 L66 32 L80 52 Z"/>
<rect class="am" x="16" y="52" width="64" height="24" rx="3"/>
<path class="linea-cl" d="M18 64 H78"/>
<circle class="ro" cx="64" cy="30" r="7"/><path d="M64 23 Q66 16 72 14"/>`,
    "olive oil": `<path class="am" d="M36 36 Q36 30 40 28 V16 H48 V28 Q52 30 52 36 V82 H36 Z"/>
<rect class="ma" x="39" y="10" width="10" height="7" rx="2"/>
<path class="ve" d="M62 46 Q70 34 82 38 Q76 50 62 46 Z"/>
<ellipse class="ve" cx="68" cy="64" rx="8" ry="10"/>`,
    "i want a coffee": `<path class="fino" d="M38 30 q-5 -6 0 -12 M48 30 q-5 -6 0 -12 M58 30 q-5 -6 0 -12"/>
<ellipse class="cl" cx="46" cy="76" rx="32" ry="5"/>
<path d="M64 44 Q78 44 78 54 Q78 64 64 64"/>
<path class="cl" d="M26 38 H66 V56 Q66 72 46 72 Q26 72 26 56 Z"/>
<path class="ma sb" d="M28 40 H64 V46 H28 Z"/>`,
    // ----- Tienda y pagar -----
    "gift": `<rect class="ro" x="22" y="42" width="52" height="38" rx="3"/>
<rect class="ro" x="18" y="32" width="60" height="12" rx="3"/>
<rect class="am" x="43" y="32" width="10" height="48"/>
<path class="am" d="M48 32 C40 16 24 22 36 32 Z M48 32 C56 16 72 22 60 32 Z"/>`,
    "price": `<path class="am" d="M14 48 L34 26 H78 Q82 26 82 30 V66 Q82 70 78 70 H34 Z"/>
<circle class="cl" cx="31" cy="48" r="4"/>
<path d="M70 38 Q62 32 57 40 Q53 48 57 56 Q62 64 70 58 M50 45 H63 M50 51 H63"/>`,
    "cash": `<rect class="ve" x="26" y="20" width="56" height="34" rx="4"/>
<rect class="ve" x="14" y="32" width="56" height="34" rx="4"/>
<circle class="cl" cx="42" cy="49" r="9"/>
<circle class="am" cx="68" cy="70" r="13"/><circle class="fino-c" cx="68" cy="70" r="7"/>`,
    "card": `<rect class="az" x="12" y="26" width="72" height="46" rx="7"/>
<rect class="am" x="22" y="38" width="16" height="12" rx="2"/>
<path d="M22 62 H44 M52 62 H62 M68 62 H74"/>`,
    "receipt": `<path class="cl" d="M28 14 H68 V78 L63 83 L58 78 L53 83 L48 78 L43 83 L38 78 L33 83 L28 78 Z"/>
<path class="fino" d="M36 26 H60 M36 35 H54 M36 44 H60 M36 53 H50"/>
<path d="M36 66 H60"/>`,
    "card machine": `<rect class="am" x="34" y="10" width="28" height="22" rx="3"/>
<path class="az" d="M28 30 Q28 24 34 24 H62 Q68 24 68 30 V80 Q68 84 64 84 H32 Q28 84 28 80 Z"/>
<rect class="cl" x="34" y="32" width="28" height="14" rx="2"/>
<path class="puntos" d="M38 56 h0 M48 56 h0 M58 56 h0 M38 65 h0 M48 65 h0 M58 65 h0 M38 74 h0 M48 74 h0 M58 74 h0"/>`,
    "box": `<path class="ma" d="M18 40 L32 30 H80 L66 40 Z"/>
<rect class="ma" x="18" y="40" width="48" height="40" rx="2"/>
<path class="ma" d="M66 40 L80 30 V70 L66 80 Z"/>
<path d="M36 40 V54 M50 34 L36 40"/>`,
    "gift basket": `<path class="grueso" d="M24 50 Q48 6 72 50"/><path class="grueso-ma" d="M24 50 Q48 6 72 50"/>
<path class="ve" d="M40 50 V34 Q40 30 43 29 V22 H47 V29 Q50 30 50 34 V50 Z"/>
<path class="am" d="M52 50 L66 36 L70 50 Z"/>
<path class="ma" d="M16 50 H80 L74 80 Q73 84 69 84 H27 Q23 84 22 80 Z"/>
<path d="M22 62 H74 M25 72 H71"/>`,
    // ----- Direcciones y lugares -----
    "turn left": flecha("M62 82 V52 Q62 38 48 38 H34", "M38 22 L16 38 L38 54 Z"),
    "turn right": flecha("M34 82 V52 Q34 38 48 38 H62", "M58 22 L80 38 L58 54 Z"),
    "go straight on": flecha("M48 84 V42", "M30 46 L48 18 L66 46 Z"),
    "upstairs": escaleras + flecha("M28 60 V34", "M18 38 L28 22 L38 38 Z"),
    "downstairs": escaleras + flecha("M28 22 V48", "M18 44 L28 60 L38 44 Z"),
    "the airport": `<path class="az" d="M22 46 L16 28 H25 L36 46 Z"/>
<path class="cl" d="M14 52 Q14 46 22 46 H70 Q82 46 85 52 Q82 58 70 58 H22 Q14 58 14 52 Z"/>
<path class="az" d="M40 52 H56 L46 74 H37 Z"/>
<path class="puntos-az" d="M58 51 h0 M64 51 h0 M70 51 h0"/>`,
    // ----- Casa y rutina -----
    "table": `<rect class="ma" x="12" y="42" width="72" height="9" rx="3"/>
<path class="grueso-palo" d="M22 51 V80 M74 51 V80"/>
<path d="M22 51 V80 M74 51 V80"/>
<rect class="cl" x="40" y="30" width="14" height="12" rx="2"/>`,
    "i go to bed": `<path class="am" d="M70 14 a10 10 0 1 0 8 15 a8 8 0 1 1 -8 -15 Z"/>
<rect class="ma" x="12" y="34" width="9" height="48" rx="3"/>
<rect class="cl" x="21" y="56" width="63" height="14"/>
<rect class="az" x="40" y="50" width="44" height="20" rx="3"/>
<rect class="cl" x="24" y="46" width="16" height="10" rx="4"/>
<path d="M84 50 V82 M21 70 H84"/>`,
    "i wake up": `<circle class="am" cx="30" cy="30" r="8"/><circle class="am" cx="66" cy="30" r="8"/>
<path d="M34 74 L28 82 M62 74 L68 82 M14 46 L8 44 M14 56 L8 58 M82 46 L88 44 M82 56 L88 58"/>
<circle class="ro" cx="48" cy="52" r="25"/><circle class="cl" cx="48" cy="52" r="18"/>
<path d="M48 52 V40 M48 52 H58"/>`,
    "i have breakfast": `<circle class="az" cx="42" cy="52" r="28"/>
<path class="cl" d="M30 48 C24 38 38 32 46 38 C56 32 64 44 56 52 C60 62 44 66 38 58 C28 62 24 52 30 48 Z"/>
<circle class="am" cx="44" cy="49" r="7"/>
<path class="am" d="M62 70 Q58 58 68 56 Q80 54 82 64 V84 H62 Z"/>`,
    "i take a shower": `<path class="tubo" d="M72 12 V22 Q72 28 66 28 H56"/>
<path class="cl" d="M38 30 H60 L56 38 H42 Z"/>` + gotas([[43, 43], [55, 45], [48, 55], [60, 57], [40, 59]]) + `
<path class="cl" d="M16 70 H80 V73 Q80 84 68 84 H28 Q16 84 16 73 Z"/>`,
    "i watch tv": `<path d="M40 24 L32 12 M56 24 L64 12 M40 80 H56 M48 72 V80"/>
<rect class="ma" x="14" y="24" width="68" height="48" rx="7"/>
<rect class="az" x="20" y="30" width="56" height="36" rx="4"/>
<path class="cl" d="M42 40 L58 48 L42 56 Z"/>`,
    "cook": `<path class="fino" d="M38 28 q-5 -6 0 -12 M48 28 q-5 -6 0 -12 M58 28 q-5 -6 0 -12"/>
<path class="grueso" d="M22 50 H12 M74 50 H84"/>
<path class="ro" d="M22 42 H74 V68 Q74 80 62 80 H34 Q22 80 22 68 Z"/>
<path class="cl" d="M18 42 Q48 26 78 42 Z"/><circle class="cl" cx="48" cy="32" r="4"/>`,
    "drive": `<path class="ro" d="M12 62 Q12 54 20 54 L30 40 Q32 36 38 36 H60 Q64 36 68 40 L76 54 Q84 54 84 62 V68 H12 Z"/>
<path class="cl" d="M33 52 L40 42 H47 V52 Z M53 52 V42 H61 L67 52 Z"/>
<circle class="ne" cx="28" cy="68" r="8"/><circle class="ne" cx="68" cy="68" r="8"/>
<circle class="cl" cx="28" cy="68" r="3"/><circle class="cl" cx="68" cy="68" r="3"/>`,
    "swim": `<circle class="cl" cx="36" cy="44" r="9"/>
<path class="grueso" d="M44 50 Q56 28 72 40"/><path class="grueso-ro" d="M44 50 Q56 28 72 40"/>
<path class="ola" d="M10 58 q8 -8 16 0 t16 0 t16 0 t16 0 t16 0"/>
<path class="ola" d="M16 72 q8 -8 16 0 t16 0 t16 0 t16 0"/>`,
    "study": `<path class="cl" d="M12 34 Q30 26 48 36 Q66 26 84 34 V74 Q66 66 48 76 Q30 66 12 74 Z"/>
<path d="M48 36 V76"/>
<path class="fino" d="M20 44 Q30 40 40 46 M20 54 Q30 50 40 56 M56 46 Q66 40 76 44 M56 56 Q66 50 76 54"/>`,
    // ----- Tiempo y cuerpo -----
    "it's raining": `<path class="cl" d="M26 54 Q14 54 14 44 Q14 34 26 34 Q28 20 44 20 Q58 20 62 32 Q78 30 80 44 Q80 54 70 54 Z"/>` +
      gotas([[30, 62], [46, 64], [62, 62], [38, 74], [54, 76]]),
    "it's sunny": `<path class="rayo" d="M70 48 H80 M63.6 63.6 L70.6 70.6 M48 70 V80 M32.4 63.6 L25.4 70.6 M26 48 H16 M32.4 32.4 L25.4 25.4 M48 26 V16 M63.6 32.4 L70.6 25.4"/>
<circle class="am" cx="48" cy="48" r="16"/>`,
    "it's cold": `<path class="grueso" d="M48 16 V80 M20 32 L76 64 M20 64 L76 32"/>
<path class="grueso-az" d="M48 16 V80 M20 32 L76 64 M20 64 L76 32"/>
<path class="rama" d="M40 20 L48 28 L56 20 M40 76 L48 68 L56 76"/>`,
    "tooth": `<path class="cl" d="M30 20 Q18 20 18 36 Q18 50 27 58 L31 80 Q34 85 38 80 L43 62 Q48 57 53 62 L58 80 Q62 85 65 80 L69 58 Q78 50 78 36 Q78 20 66 20 Q56 20 48 27 Q40 20 30 20 Z"/>
<path class="fino-az" d="M72 12 V20 M68 16 H76"/>`,
    "foot": `<path class="am" d="M40 42 Q30 52 32 66 Q34 82 46 82 Q58 82 58 68 Q58 58 62 48 Q66 36 54 34 Q46 34 40 42 Z"/>
<circle class="am" cx="38" cy="28" r="5"/><circle class="am" cx="49" cy="23" r="5"/><circle class="am" cx="59" cy="24" r="4"/><circle class="am" cx="66" cy="30" r="3.5"/><circle class="am" cx="69" cy="38" r="3"/>`
  };
  for (const id of Object.keys(palabras)) palabras[id] = circulo + palabras[id];

  const escenas = {
    // Entran dos turistas al bar por la noche
    "bar-llegan": fondo +
      '<rect class="ma" x="22" y="42" width="44" height="90" rx="4"/><circle class="am" cx="58" cy="90" r="3"/>' +
      persona(86, "az") + persona(112, "ro") + ventana(134, 22, true) + lampara(236) +
      mesa(206, 60) +
      '<path d="M188 78 V132 M202 112 V132"/><rect class="ma" x="186" y="106" width="20" height="7" rx="2"/>' +
      '<path d="M284 78 V132 M270 112 V132"/><rect class="ma" x="266" y="106" width="20" height="7" rx="2"/>' +
      '<rect class="ro" x="232" y="80" width="8" height="12" rx="2"/><path d="M236 80 V74"/>' +
      '<path d="M262 56 H308"/>' + botella(273, "ve") + botella(289, "am") + '<rect class="cl" x="298" y="46" width="8" height="10" rx="2"/>',
    // Una clienta levanta la mano: quiere beber algo
    "bar-agua": fondo + lampara(200) + ventana(30, 24, false) +
      persona(92, "az", true) + '<path class="grueso" d="M104 98 H128"/><path class="grueso-ma" d="M104 98 H128"/>' + vaso(118, 82, "az") +
      '<path class="grueso" d="M224 90 L236 58"/><path class="grueso-ve" d="M224 90 L236 58"/><circle class="cl" cx="237" cy="54" r="5"/>' +
      sentada(212, "ve") + mesa(168, 90) +
      '<path class="az" d="M250 96 V80 Q250 76 253 75 V68 H257 V75 Q260 76 260 80 V96 Z"/>',
    // La pareja ha terminado de cenar y pide la cuenta
    "bar-cuenta": fondo + lampara(196) + ventana(250, 22, true) +
      persona(64, "az", true) + '<path class="cl" d="M82 88 H98 V106 L94 109 L90 106 L86 109 L82 106 Z"/><path class="fino" d="M86 94 H94 M86 99 H92"/>' +
      sentada(170, "ro") + sentada(222, "ve") + mesa(140, 112) +
      '<ellipse class="cl" cx="172" cy="94" rx="14" ry="3"/><ellipse class="cl" cx="220" cy="94" rx="14" ry="3"/>' +
      '<path class="grueso" d="M232 88 L244 64"/><path class="grueso-ve" d="M232 88 L244 64"/><circle class="cl" cx="245" cy="60" r="5"/>',
    // Tienda de ropa: la clienta trae una camiseta azul
    "tienda-negro": fondo +
      '<path d="M170 40 H300 M178 40 V132 M292 40 V132"/>' +
      '<path class="fino" d="M196 40 V46 M222 40 V46 M248 40 V46 M274 40 V46"/>' +
      camiseta(196, 46, "ng") + camiseta(222, 46, "ve") + camiseta(248, 46, "ng") + camiseta(274, 46, "am") +
      persona(80, "ro", true) + camiseta(108, 82, "az") +
      '<rect class="cl" x="14" y="24" width="32" height="56" rx="4"/>',
    // Un cliente se acerca al mostrador con una gorra
    "tienda-precio": fondo +
      '<path d="M20 52 H120 M20 88 H120"/>' +
      '<path class="ro" d="M30 52 Q30 38 44 38 Q58 38 58 52 Z M58 52 H68"/><path class="az" d="M78 52 Q78 38 92 38 Q106 38 106 52 Z M106 52 H116"/>' +
      '<path class="ve" d="M30 88 Q30 74 44 74 Q58 74 58 88 Z M58 88 H68"/><path class="am" d="M78 88 Q78 74 92 74 Q106 74 106 88 Z M106 88 H116"/>' +
      persona(158, "ve", true) + '<path class="az" d="M172 92 Q172 80 184 80 Q196 80 196 92 Z M196 92 H204"/>' +
      '<path class="am" d="M186 70 L196 60 H218 Q221 60 221 63 V77 Q221 80 218 80 H196 Z"/><circle class="cl" cx="194" cy="70" r="2.5"/>' +
      mostrador(228, 80) + '<path class="az" d="M266 92 V78 Q266 74 270 74 H282 Q286 74 286 78 V92 Z"/><rect class="cl" x="270" y="78" width="12" height="6" rx="1"/>',
    // Tienda de vinos y jamones en Navidad
    "tienda-regalo": fondo +
      '<path d="M182 18 H306"/>' +
      '<path d="M200 18 V26 M240 18 V26 M280 18 V26"/>' +
      '<path class="ro" d="M197 26 H203 L205 34 C218 42 218 64 200 68 C182 64 182 42 195 34 Z"/><path class="linea-cl" d="M192 46 Q192 58 200 61"/>' +
      '<path class="ro" d="M237 26 H243 L245 34 C258 42 258 64 240 68 C222 64 222 42 235 34 Z"/><path class="linea-cl" d="M232 46 Q232 58 240 61"/>' +
      '<path class="ro" d="M277 26 H283 L285 34 C298 42 298 64 280 68 C262 64 262 42 275 34 Z"/><path class="linea-cl" d="M272 46 Q272 58 280 61"/>' +
      '<path d="M188 74 H308"/>' + botella(198, "ve", 74) + botella(214, "ro", 74) + botella(230, "ve", 74) + botella(246, "am", 74) + botella(262, "ve", 74) + botella(278, "ro", 74) + botella(294, "ve", 74) +
      mostrador(150, 150) +
      '<path class="grueso" d="M196 92 Q216 64 236 92"/><path class="grueso-ma" d="M196 92 Q216 64 236 92"/><path class="ma" d="M190 92 H242 L238 112 H194 Z"/>' + botella(214, "ve", 92) +
      persona(70, "az", true) + '<path class="fino" d="M36 88 H22 M38 100 H18 M36 112 H24"/>' +
      '<path class="ve" d="M118 132 L130 96 L142 132 Z"/><circle class="am" cx="130" cy="94" r="4"/>',
    // Recepción del hotel: llega un huésped con maleta
    "hotel-llegada": fondo +
      '<rect class="cl" x="196" y="20" width="96" height="44" rx="4"/>' +
      '<path class="fino" d="M214 30 V40 M238 30 V40 M262 30 V40 M214 48 V58 M238 48 V58 M262 48 V58"/>' +
      '<circle class="am" cx="214" cy="42" r="3"/><circle class="am" cx="238" cy="42" r="3"/><circle class="am" cx="262" cy="42" r="3"/><circle class="am" cx="286" cy="60" r="0"/>' +
      mostrador(176, 132) + '<path class="am" d="M226 92 Q226 80 236 80 Q246 80 246 92 Z"/><path d="M236 80 V76"/>' +
      persona(92, "ve", true) +
      '<path d="M116 92 V86 H130 V92"/><rect class="ro" x="108" y="92" width="30" height="36" rx="5"/><path d="M114 132 V128 M132 132 V128"/>' +
      lampara(60),
    // De noche, una huésped pregunta por el desayuno
    "hotel-desayuno": fondo + ventana(24, 22, true) +
      mostrador(180, 128) +
      '<circle class="cl" cx="276" cy="44" r="16"/><path d="M276 44 V34 M276 44 H284"/>' +
      persona(130, "az", true) +
      burbuja(54, 18, '<path class="cl" d="M70 34 H90 V42 Q90 50 80 50 Q70 50 70 42 Z"/><path d="M90 37 Q96 37 96 42 Q96 46 90 46"/>' +
        '<path class="am" d="M100 48 Q98 34 110 34 Q120 34 118 48 Z"/>'),
    // En la calle: una turista con un mapa
    "calle-bus": fondo +
      '<rect class="cl" x="16" y="34" width="40" height="98" rx="3"/><rect class="am" x="60" y="56" width="36" height="76" rx="3"/>' +
      '<path class="fino" d="M26 48 H46 M26 62 H46 M26 76 H46 M70 70 H86 M70 84 H86"/>' +
      '<path d="M140 132 V48"/><circle class="az" cx="140" cy="40" r="13"/><rect class="cl" x="133" y="34" width="14" height="10" rx="2"/>' +
      persona(188, "ro", true) +
      '<path class="am" d="M200 82 L214 76 L228 82 L242 76 V100 L228 106 L214 100 L200 106 Z"/><path d="M214 76 V100 M228 82 V106"/>' +
      '<path class="ve" d="M244 124 V94 Q244 86 252 86 H312 V124 Z"/><path class="cl" d="M252 94 H266 V106 H252 Z M272 94 H286 V106 H272 Z M292 94 H306 V106 H292 Z"/>' +
      '<circle class="ne" cx="262" cy="126" r="7"/><circle class="ne" cx="298" cy="126" r="7"/><circle class="cl" cx="262" cy="126" r="2.5"/><circle class="cl" cx="298" cy="126" r="2.5"/>',
    // Un señor mayor busca un banco
    "calle-banco": fondo +
      '<path class="cl" d="M168 48 L240 18 L312 48 Z"/>' +
      '<rect class="cl" x="172" y="48" width="136" height="10"/>' +
      '<path class="grueso" d="M186 60 V128 M214 60 V128 M266 60 V128 M294 60 V128"/><path class="grueso-cl" d="M186 60 V128 M214 60 V128 M266 60 V128 M294 60 V128"/>' +
      '<rect class="ma" x="226" y="84" width="28" height="48" rx="2"/>' +
      '<circle class="am" cx="240" cy="36" r="7"/><path class="fino" d="M243 32 Q238 30 237 35 Q236 40 241 40 M235 35 H241"/>' +
      persona(96, "az") + '<path d="M110 112 L122 104 V132"/>' +
      '<path d="M40 132 V62"/><rect class="ve" x="24" y="44" width="32" height="20" rx="3"/><path class="cl" d="M30 54 H46 M40 48 L46 54 L40 60" />',
    // La jefa sale a buscarte y os dais la mano
    "entrevista-saludo": fondo + ventana(236, 22, false) +
      '<rect class="ma" x="20" y="40" width="44" height="92" rx="4"/><circle class="am" cx="56" cy="88" r="3"/>' +
      persona(126, "ro", true) + persona(196, "az", true) +
      '<path class="grueso" d="M138 102 L160 108 L182 102"/><path class="grueso-cl" d="M138 102 L160 108 L182 102"/>' +
      '<path class="ve" d="M272 98 Q262 80 276 70 Q290 80 280 98 Z"/><path class="ma" d="M266 98 H290 L286 132 H270 Z"/>',
    // Te preguntan por los horarios
    "entrevista-horario": fondo +
      '<rect class="cl" x="24" y="22" width="58" height="52" rx="5"/><rect class="ro" x="24" y="22" width="58" height="12" rx="5"/>' +
      '<path class="fino" d="M30 46 H76 M30 56 H76 M30 66 H76 M44 38 V72 M60 38 V72"/><path class="am sb" d="M61 47 H75 V55 H61 Z"/>' +
      '<circle class="cl" cx="128" cy="44" r="18"/><path d="M128 44 V32 M128 44 H138"/>' +
      sentada(236, "ro") + mesa(176, 120) +
      '<rect class="cl" x="196" y="86" width="22" height="10" rx="1"/>' +
      persona(170, "az", true)
  };

  window.CURSO_ILUSTRACIONES = { palabras, escenas };
})();
