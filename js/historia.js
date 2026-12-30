// Historia: los mismos puntos pasan del mapa al gráfico de altitud según se baja

function iniciarHistoria() {
  const svg = d3.select("#svg-historia");
  const PASOS = [
    { vista: "mapa",  periodo: "1986-2005", zona: null },
    { vista: "mapa",  periodo: "2041-2060", zona: null },
    { vista: "mapa",  periodo: "2041-2060", zona: "Pirineos", nombres: ["Baqueira-Beret", "Grandvalira", "Formigal", "Piau-Engaly", "Masella"] },
    { vista: "mapa",  periodo: "2041-2060", zona: "Alpes", nombres: ["Tignes - Val d'Isère", "Les Deux Alpes", "Zermatt", "St. Anton", "Kitzbühel"] },
    { vista: "altura", periodo: "1986-2005" },
    { vista: "altura", periodo: "2041-2060" }
  ];
  const ENCUADRE = { Pirineos: [[-0.9, 42.1], [2.6, 43.1]], Alpes: [[5.6, 44.2], [13.6, 47.9]] };
  let ancho, alto, proyeccion, x, y, tierra, puntos, extra, rotulos, actual = -1;

  function preparar() {
    ancho = svg.node().clientWidth; alto = svg.node().clientHeight;
    svg.attr("viewBox", [0, 0, ancho, alto]).html("");
    proyeccion = proyeccionEuropa(ancho, alto);
    x = d3.scaleLinear([0, 3000], [54, ancho - 36]);
    y = d3.scaleLinear([0, 300], [alto - 48, 26]);
    tierra = svg.append("g");
    tierra.selectAll("path").data(mapaEuropa.features).join("path").attr("class", "pais").attr("d", d3.geoPath(proyeccion));
    extra = svg.append("g"); // ejes, por debajo de los puntos
    puntos = svg.append("g").selectAll("path").data(d3.sort(estaciones, d => d.km)).join("path")
      .attr("stroke", "#123f66").attr("stroke-width", .6)
      .on("mousemove", (ev, d) => mostrarEtiqueta(ev, d, valores(d.id, "altas", PASOS[actual].periodo)))
      .on("mouseleave", ocultarEtiqueta);
    rotulos = svg.append("g").style("pointer-events", "none"); // textos, por encima
    puntos.each(d => { d.mapa = proyeccion([d.lng, d.lat]); });
  }

  // Desplazamiento y escala para acercar el mapa a una zona
  function encuadre(zona) {
    if (!zona) return { k: 1, tx: 0, ty: 0 };
    const [a, b] = ENCUADRE[zona];
    const esquinas = [a, b, [a[0], b[1]], [b[0], a[1]]].map(proyeccion);
    const [x0, x1] = d3.extent(esquinas, d => d[0]), [y0, y1] = d3.extent(esquinas, d => d[1]);
    const k = Math.min(ancho / (x1 - x0), alto / (y1 - y0)) * .92;
    return { k, tx: ancho / 2 - k * (x0 + x1) / 2, ty: alto / 2 - k * (y0 + y1) / 2 };
  }

  function ir(i, rapido = false) {
    if (i === actual && !rapido) return;
    actual = i;
    ocultarEtiqueta();
    const p = PASOS[i], enMapa = p.vista === "mapa";
    const v = d => valores(d.id, "altas", p.periodo);
    const t = svg.transition().duration(rapido ? 0 : DURACION * 1.3).ease(d3.easeCubicInOut);
    const { k, tx, ty } = encuadre(p.zona);

    tierra.transition(t).attr("transform", `translate(${tx},${ty}) scale(${k})`).style("opacity", enMapa ? 1 : 0);
    [extra, rotulos].forEach(g => g.interrupt().style("opacity", 0).html(""));

    const destacado = d => d.macrorregion === "Alpes" || d.macrorregion === "Pirineos";
    const color = d => {
      if (enMapa) return COLOR[clase(v(d))];
      return d.macrorregion === "Pirineos" ? "#ffd84d" : d.macrorregion === "Alpes" ? "#c9b6f2" : "#7fa3c2";
    };
    const forma = d => enMapa ? FORMA[clase(v(d))] : d.macrorregion === "Pirineos" ? d3.symbolDiamond : d3.symbolCircle;
    const escala = p.zona ? 2.6 : enMapa ? 1 : 1.5;
    puntos.attr("d", d => dibujoSimbolo(forma(d), tamano(d) * escala * (!enMapa && d.macrorregion === "Pirineos" ? 1.7 : 1)));
    puntos.filter(d => !enMapa && d.macrorregion === "Pirineos").raise();
    puntos.transition(t)
      .attr("transform", d => enMapa ? `translate(${d.mapa[0] * k + tx},${d.mapa[1] * k + ty})`
                                     : `translate(${x(Math.min(3000, d.cota_media))},${y(Math.min(300, v(d).natural))})`)
      .attr("fill", color)
      .style("opacity", d => enMapa ? .92 : destacado(d) ? .85 : .16);

    if (enMapa) leyenda("#leyenda-historia", LEYENDA_CLASES);
    else leyenda("#leyenda-historia", [["Alpes", "#c9b6f2", d3.symbolCircle], ["Pirineos", "#ffd84d", d3.symbolDiamond], ["Resto de Europa", "#7fa3c2", d3.symbolCircle]]);

    if (p.nombres) dibujarNombres(p.nombres, k, tx, ty);
    if (!enMapa) dibujarEjes(v);
    const izq = !enMapa; // en el gráfico, el periodo va arriba a la izquierda, donde no hay puntos
    texto(p.periodo, izq ? 66 : ancho - 30, 62, izq ? "start" : "end").style("font", "600 36px 'Barlow Condensed'");
    texto(p.periodo === PERIODOS[0] ? "periodo de referencia" : "emisiones altas", izq ? 66 : ancho - 30, 84, izq ? "start" : "end");
    [extra, rotulos].forEach(g => g.transition().delay(rapido ? 0 : DURACION * .9).duration(DURACION / 2).style("opacity", 1));
  }

  // Texto con un borde del color del fondo para que se lea encima de los puntos
  function texto(t, px, py, ancla = "start") {
    return rotulos.append("text").attr("class", "fuerte").attr("x", px).attr("y", py).attr("text-anchor", ancla)
      .style("paint-order", "stroke").attr("stroke", "#123f66").attr("stroke-width", 5).attr("stroke-linejoin", "round").text(t);
  }

  function dibujarNombres(nombres, k, tx, ty) {
    nombres.forEach(n => {
      const d = d3.greatest(estaciones.filter(e => e.nombre.startsWith(n) && (e.macrorregion === "Pirineos" || e.macrorregion === "Alpes")), e => e.km);
      if (!d) return;
      const px = d.mapa[0] * k + tx, py = d.mapa[1] * k + ty, izq = px > ancho * .8;
      texto(d.nombre.split(/ -|\//)[0].replace("-Beret", ""), px + (izq ? -11 : 11), py + 5, izq ? "end" : "start");
    });
  }

  function dibujarEjes(v) {
    // franja de altitud que se compara
    extra.append("rect").attr("x", x(1800)).attr("width", x(2200) - x(1800)).attr("y", y(300)).attr("height", y(0) - y(300)).attr("fill", "#fff").attr("fill-opacity", .07);
    extra.append("g").attr("transform", "translate(54,0)").call(g => ejeY(g, y, ancho - 90, 6));
    extra.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - 48})`).call(d3.axisBottom(x).ticks(6).tickSize(0).tickPadding(10).tickFormat(num));
    extra.append("text").attr("x", ancho - 36).attr("y", alto - 6).attr("text-anchor", "end").text("Altitud media de la estación (m)");
    extra.append("text").attr("x", 58).attr("y", 14).text("Días de nieve natural al año");
    extra.append("line").attr("class", "umbral").attr("x1", 54).attr("x2", ancho - 36).attr("y1", y(MINIMO)).attr("y2", y(MINIMO));
    texto("Mínimo: 100 días", 60, y(MINIMO) - 8);
    [["Alpes", "#c9b6f2"], ["Pirineos", "#ffd84d"]].forEach(([zona, color]) => {
      const m = d3.median(estaciones.filter(d => d.macrorregion === zona && d.cota_media >= 1800 && d.cota_media <= 2200), d => v(d).natural);
      rotulos.append("line").attr("x1", x(1800)).attr("x2", x(2200)).attr("y1", y(m)).attr("y2", y(m)).attr("stroke", color).attr("stroke-width", 4);
      texto(`${zona}: ${num(m)}`, x(2200) + 8, y(m) + 5).style("font-size", "17px");
    });
  }

  preparar();
  ir(0, true);

  // Avisa cuando un texto pasa por el centro de la pantalla
  const observador = new IntersectionObserver(entradas => {
    entradas.filter(e => e.isIntersecting).forEach(e => {
      d3.selectAll(".paso").classed("activo", false);
      e.target.classList.add("activo");
      ir(+e.target.dataset.paso);
    });
  }, { rootMargin: innerWidth <= 900 ? "-70% 0px -29% 0px" : "-50% 0px -49% 0px" });
  document.querySelectorAll(".paso").forEach(p => observador.observe(p));
  alRedimensionar(() => { preparar(); ir(Math.max(0, actual), true); });
}
