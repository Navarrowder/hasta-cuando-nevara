// Funciones y datos que usan todos los gráficos

const PERIODOS = ["1986-2005", "2021-2040", "2041-2060", "2081-2100"];
const COLOR = { natural: "#ffffff", artificial: "#6db8f2", insuficiente: "#f08a45" };
const NOMBRE_CLASE = {
  natural: "Nieve natural suficiente",
  artificial: "Solo con nieve artificial",
  insuficiente: "Ni con nieve artificial"
};
// Además del color, cada clase tiene su forma (para personas con daltonismo)
const FORMA = { natural: d3.symbolCircle, artificial: d3.symbolSquare, insuficiente: d3.symbolTriangle };
const MINIMO = 100; // regla de los 100 días

const SIN_MOVIMIENTO = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DURACION = SIN_MOVIMIENTO ? 0 : 900;

// Números con formato español: 3.139 y 32,7
const num = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const pct = v => Math.round(v * 100) + "\u00a0%";

let estaciones = [];         // una fila por estación (solo operativas)
let clima = new Map();       // id -> "escenario|periodo" -> valores
let mapaEuropa;

// Devuelve los valores de una estación. 1986-2005 es igual en los dos escenarios.
function valores(id, escenario, periodo) {
  const clave = periodo === PERIODOS[0] ? "historico|" + periodo : escenario + "|" + periodo;
  return clima.get(id).get(clave);
}

// Clasifica una estación. "vision" permite usar el percentil 10 o el 90.
function clase(v, vision = "") {
  if (v["natural" + vision] >= MINIMO) return "natural";
  if (v["gestionada" + vision] >= MINIMO) return "artificial";
  return "insuficiente";
}

async function cargarDatos() {
  const [e, c, m] = await Promise.all([
    d3.csv("datos/estaciones.csv", d3.autoType),
    d3.csv("datos/clima.csv", d3.autoType),
    d3.json("datos/mapa_europa.json")
  ]);
  estaciones = e.filter(d => d.estado === "operativa");
  estaciones.forEach(d => { d.nombre = String(d.nombre); d.km = d.km || 0; });
  clima = d3.rollup(c, filas => filas[0], d => d.id, d => d.escenario + "|" + d.periodo);
  mapaEuropa = m;
}

// ---------- Etiqueta emergente ----------
const etiqueta = d3.select("#etiqueta");
function mostrarEtiqueta(evento, d, v) {
  etiqueta.html("").style("opacity", 1);
  etiqueta.append("strong").text(d.nombre);
  etiqueta.append("div").text(`${d.pais}, ${num(d.cota_min)} a ${num(d.cota_max)} m`);
  etiqueta.append("div").text(`Nieve natural: ${v.natural} días`);
  etiqueta.append("div").text(`Con artificial: ${v.gestionada} días`);
  const caja = etiqueta.node().getBoundingClientRect();
  etiqueta
    .style("left", Math.min(evento.clientX + 14, innerWidth - caja.width - 8) + "px")
    .style("top", Math.max(8, evento.clientY - caja.height - 12) + "px");
}
const ocultarEtiqueta = () => etiqueta.style("opacity", 0);

// ---------- Controles (radios nativos) ----------
let contador = 0;
function grupoRadios(contenedor, titulo, opciones, inicial, alCambiar) {
  const nombre = "grupo" + contador++;
  const f = d3.select(contenedor).append("fieldset");
  f.append("legend").text(titulo);
  const l = f.append("div").attr("class", "opciones").selectAll("label").data(opciones).join("label");
  l.append("input").attr("type", "radio").attr("name", nombre)
    .attr("value", d => d[0]).property("checked", d => d[0] === inicial)
    .on("change", (ev, d) => alCambiar(d[0]));
  l.append("span").text(d => d[1]);
}
const radiosEmisiones = (c, inicial, f) =>
  grupoRadios(c, "Emisiones", [["moderadas", "Moderadas"], ["altas", "Altas"]], inicial, f);
const radiosPeriodo = (c, inicial, f) =>
  grupoRadios(c, "Periodo", PERIODOS.map(p => [p, p]), inicial, f);

// ---------- Leyendas ----------
const dibujoSimbolo = (tipo, tam) => d3.symbol(tipo, tam)();
function leyenda(selector, elementos) { // [texto, color, forma]
  const s = d3.select(selector).html("").selectAll("span").data(elementos).join("span");
  s.append("svg").attr("viewBox", "-8 -8 16 16").attr("aria-hidden", "true").append("path")
    .attr("d", d => dibujoSimbolo(d[2] || d3.symbolSquare, 110)).attr("fill", d => d[1]);
  s.append("span").text(d => d[0]);
}
const LEYENDA_CLASES = Object.keys(COLOR).map(k => [NOMBRE_CLASE[k], COLOR[k], FORMA[k]]);

// Leyenda que además cuenta cuántas estaciones hay de cada clase
function recuento(selector, clases) {
  const total = clases.length;
  const li = d3.select(selector).selectAll("li").data(Object.keys(COLOR)).join(enter => {
    const l = enter.append("li");
    l.append("svg").attr("viewBox", "-10 -10 20 20").attr("aria-hidden", "true").append("path")
      .attr("d", k => dibujoSimbolo(FORMA[k], 170)).attr("fill", k => COLOR[k]);
    l.append("b");
    l.append("small");
    return l;
  });
  li.select("b").text(k => num(clases.filter(c => c === k).length));
  li.select("small").text(k => {
    const n = clases.filter(c => c === k).length;
    return NOMBRE_CLASE[k] + (total ? ` (${pct(n / total)})` : "");
  });
}

// ---------- Mapa ----------
// Proyección cónica: conserva bien la forma de Europa
function proyeccionEuropa(ancho, alto) {
  const limites = { type: "MultiPoint", coordinates: [[-9.5, 36.5], [28, 36.5], [5, 70.5], [30, 70], [-6, 58]] };
  return d3.geoConicConformal().rotate([-10, 0]).parallels([40, 65])
    .fitExtent([[12, 12], [ancho - 12, alto - 12]], limites);
}
const tamano = d => 14 + Math.sqrt(d.km) * 5; // las estaciones grandes se ven un poco más

// Ejes con líneas de guía suaves
function ejeY(g, escala, ancho, marcas = 5) {
  g.attr("class", "eje").call(d3.axisLeft(escala).ticks(marcas).tickSize(-ancho).tickPadding(8));
}
// Vuelve a dibujar cuando cambia el ancho de la ventana
function alRedimensionar(f) {
  let ancho = innerWidth, t;
  addEventListener("resize", () => {
    if (innerWidth === ancho) return;
    ancho = innerWidth; clearTimeout(t); t = setTimeout(f, 200);
  });
}
