// Explorador: filtros que actualizan a la vez el mapa y la tabla

function iniciarExplorador() {
  const f = { pais: "Todos", escenario: "altas", periodo: "2041-2060", vision: "", km: 0 };
  let orden = { campo: "natural", sentido: -1 };
  const LIMITE = 150;

  d3.select("#pais").on("change", function () { f.pais = this.value; pintar(true); })
    .selectAll("option").data(["Todos", ...d3.sort(new Set(estaciones.map(d => d.pais)), (a, b) => a.localeCompare(b, "es"))]).join("option").text(d => d);
  radiosEmisiones("#controles-explorador", f.escenario, v => { f.escenario = v; pintar(); });
  radiosPeriodo("#controles-explorador", f.periodo, v => { f.periodo = v; pintar(); });
  grupoRadios("#vision", "Según los modelos", [["_p10", "Pesimista"], ["", "Central"], ["_p90", "Optimista"]], "", v => { f.vision = v; pintar(); });
  d3.select("#vision").select("fieldset").attr("id", null);
  d3.select("#km").on("input", function () {
    f.km = +this.value;
    d3.select("#km-valor").text(f.km ? `${f.km} km o más` : "todas");
    pintar();
  });

  // Mapa con zoom
  const svg = d3.select("#mapa-explorador svg");
  let ancho, alto, proyeccion, capaTierra, capaPuntos, zoom, t = d3.zoomIdentity;
  function prepararMapa() {
    ancho = svg.node().clientWidth; alto = svg.node().clientHeight;
    svg.attr("viewBox", [0, 0, ancho, alto]).html("");
    proyeccion = proyeccionEuropa(ancho, alto);
    capaTierra = svg.append("g");
    capaTierra.selectAll("path").data(mapaEuropa.features).join("path").attr("class", "pais").attr("d", d3.geoPath(proyeccion));
    capaPuntos = svg.append("g");
    zoom = d3.zoom().scaleExtent([1, 40]).filter(ev => ev.type !== "wheel" || ev.ctrlKey).on("zoom", ev => { t = ev.transform; colocar(); });
    // la rueda solo acerca el mapa si se pulsa Ctrl, para no bloquear el scroll de la página
    svg.call(zoom).on("dblclick.zoom", null);
  }
  function colocar() {
    capaTierra.attr("transform", t);
    capaPuntos.selectAll("path").attr("transform", d => { const p = t.apply(proyeccion([d.lng, d.lat])); return `translate(${p})`; });
  }
  const mover = tr => svg.transition().duration(DURACION).call(zoom.transform, tr);
  d3.select("#acercar").on("click", () => svg.transition().duration(DURACION / 2).call(zoom.scaleBy, 1.8));
  d3.select("#alejar").on("click", () => svg.transition().duration(DURACION / 2).call(zoom.scaleBy, 1 / 1.8));

  // Tabla
  const COLUMNAS = [["nombre", "Estación"], ["pais", "País"], ["cota_media", "Altitud media"], ["natural", "Nieve natural"], ["gestionada", "Con artificial"]];
  const th = d3.select(".tabla thead").append("tr").selectAll("th").data(COLUMNAS).join("th").attr("scope", "col").attr("class", (d, i) => i > 1 ? "num" : null);
  th.append("button").attr("type", "button").on("click", (ev, [c]) => {
    orden = { campo: c, sentido: orden.campo === c ? -orden.sentido : (c === "nombre" || c === "pais" ? 1 : -1) };
    pintar();
  });

  function pintar(encuadrar = false) {
    const val = d => valores(d.id, f.escenario, f.periodo);
    const lista = estaciones.filter(d => (f.pais === "Todos" || d.pais === f.pais) && d.km >= f.km);
    recuento("#recuento-explorador", lista.map(d => clase(val(d), f.vision)));

    capaPuntos.selectAll("path").data(d3.sort(lista, d => d.km), d => d.id).join("path")
      .attr("d", d => dibujoSimbolo(FORMA[clase(val(d), f.vision)], tamano(d) * (f.pais === "Todos" ? 1 : 2)))
      .attr("fill", d => COLOR[clase(val(d), f.vision)]).attr("stroke", "#123f66").attr("stroke-width", .6).style("cursor", "pointer")
      .on("mousemove", (ev, d) => mostrarEtiqueta(ev, d, val(d))).on("mouseleave", ocultarEtiqueta)
      .on("click", (ev, d) => abrir(d));
    if (encuadrar) {
      if (f.pais === "Todos" || !lista.length) mover(d3.zoomIdentity);
      else {
        const pts = lista.map(d => proyeccion([d.lng, d.lat]));
        const [x0, x1] = d3.extent(pts, p => p[0]), [y0, y1] = d3.extent(pts, p => p[1]);
        const k = Math.min(18, .85 / Math.max((x1 - x0) / ancho, (y1 - y0) / alto, .01));
        mover(d3.zoomIdentity.translate(ancho / 2 - k * (x0 + x1) / 2, alto / 2 - k * (y0 + y1) / 2).scale(k));
      }
    }
    colocar();

    const valor = (d, c) => c === "natural" || c === "gestionada" ? val(d)[c + f.vision] : d[c];
    const filas = lista.slice().sort((a, b) => {
      const va = valor(a, orden.campo), vb = valor(b, orden.campo);
      return orden.sentido * (typeof va === "string" ? va.localeCompare(vb, "es") : va - vb) || b.km - a.km;
    }).slice(0, LIMITE);
    th.attr("aria-sort", ([c]) => c !== orden.campo ? null : orden.sentido > 0 ? "ascending" : "descending");
    th.select("button").text(([c, n]) => n + (c === orden.campo ? (orden.sentido > 0 ? " ▲" : " ▼") : ""));
    const tr = d3.select(".tabla tbody").html("").selectAll("tr").data(filas).join("tr");
    tr.append("td").append("button").attr("type", "button").text(d => d.nombre).on("click", (ev, d) => abrir(d));
    tr.append("td").text(d => d.pais);
    tr.append("td").attr("class", "num").text(d => num(d.cota_media) + " m");
    tr.append("td").attr("class", "num").text(d => valor(d, "natural"));
    tr.append("td").attr("class", "num").text(d => valor(d, "gestionada"));
    d3.select("#pie-tabla").text((lista.length > LIMITE ? `Se muestran ${LIMITE} de ${num(lista.length)} estaciones. ` : `${num(lista.length)} estaciones. `) +
      "Pulsa en una cabecera para ordenar y en un nombre para ver su ficha.");
  }
  function abrir(d) { elegirEstacion(d.id); document.getElementById("ficha").scrollIntoView(); }

  prepararMapa();
  pintar();
  alRedimensionar(() => { t = d3.zoomIdentity; prepararMapa(); pintar(); });
}
