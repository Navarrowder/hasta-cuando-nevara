// Ficha: evolución de la estación elegida, con su rango de incertidumbre

let elegirEstacion; // la usan también la portada y el explorador

function iniciarFicha() {
  let actual, escenario = "altas";
  const FAVORITAS = ["Baqueira-Beret", "Grandvalira", "Pal-Arinsal", "Ordino-Arcalís", "Piau-Engaly", "Tignes - Val d'Isère", "Les Deux Alpes", "Valdelinares"];
  const conNombre = estaciones.filter(d => d.nombre !== "Sin nombre");
  const rotulo = d => `${d.nombre} (${d.pais})`;
  const simple = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

  d3.select("#lista-estaciones").selectAll("option").data(d3.sort(conNombre, d => d.nombre)).join("option").attr("value", rotulo);
  d3.select("#atajos").selectAll("button")
    .data(FAVORITAS.map(n => d3.greatest(conNombre.filter(d => d.nombre === n), d => d.km)))
    .join("button").attr("type", "button").text(d => d.nombre.split(" -")[0].replace("-Beret", ""))
    .on("click", (ev, d) => elegirEstacion(d.id));
  radiosEmisiones("#controles-ficha", escenario, v => { escenario = v; pintar(); });

  d3.select("#buscador").on("change", function () {
    const t = simple(this.value);
    if (!t) return;
    const d = conNombre.find(e => simple(rotulo(e)) === t)
      || d3.greatest(conNombre.filter(e => simple(e.nombre).includes(t)), e => e.km);
    if (d) elegirEstacion(d.id);
    else d3.select("#aviso").text("No encuentro esa estación. Prueba con otro nombre o búscala en el mapa del final.");
  });

  elegirEstacion = id => {
    actual = estaciones.find(d => d.id === id);
    d3.select("#aviso").text("");
    d3.selectAll("#atajos button").attr("aria-pressed", d => d.id === id);
    pintar();
  };

  function veredicto(serie) {
    const [antes, , medio, final] = serie;
    const n = v => v.natural >= MINIMO, g = v => v.gestionada >= MINIMO;
    if (n(final)) return `Tenía ${antes.natural} días de nieve natural y tendría ${final.natural} a final de siglo. Sigue por encima de los 100.`;
    if (n(medio)) return `Aguanta con nieve natural hasta mediados de siglo: pasa de ${antes.natural} a ${medio.natural} días. A final de siglo se quedaría en ${final.natural}.`;
    const base = n(antes) ? `Tenía nieve natural de sobra (${antes.natural} días), pero en 2041-2060 baja a ${medio.natural}.`
                          : `Ya no llegaba a los 100 días con nieve natural en 1986-2005 (${antes.natural}).`;
    if (g(final)) return `${base} Con cañones llegaría a ${final.gestionada} días incluso a final de siglo.`;
    if (g(medio)) return `${base} Con cañones aguanta hasta mediados de siglo (${medio.gestionada} días), pero no hasta el final (${final.gestionada}).`;
    return `${base} En 2041-2060 no llegaría al mínimo ni con cañones (${medio.gestionada} días).`;
  }

  function pintar() {
    const serie = PERIODOS.map(p => valores(actual.id, escenario, p));
    d3.select("#ficha-nombre").text(rotulo(actual));
    d3.select("#ficha-veredicto").text(veredicto(serie));
    const cota = v => v ? num(v) + " m" : "ninguna";
    const datos = [
      ["Altitud de las pistas", `${num(actual.cota_min)} a ${num(actual.cota_max)} m`],
      ["Kilómetros de pistas", actual.km ? num(actual.km) : "sin dato"],
      ["Cota con nieve fiable en su región, 1986-2005", cota(serie[0].cota_fiable)],
      ["La misma cota en 2041-2060", cota(serie[2].cota_fiable)]
    ];
    const dl = d3.select("#ficha-datos").html("");
    datos.forEach(([t, v]) => { dl.append("dt").text(t); dl.append("dd").text(v); });
    dibujar(serie);
  }

  function dibujar(serie) {
    const caja = d3.select("#grafico-ficha").html("");
    const ancho = caja.node().clientWidth, alto = 430, movil = ancho < 520;
    const m = { arriba: 24, der: movil ? 14 : 150, abajo: 34, izq: 42 };
    const svg = caja.append("svg").attr("viewBox", [0, 0, ancho, alto]).attr("role", "img")
      .attr("aria-label", `Días de nieve en ${actual.nombre}. ` + PERIODOS.map((p, i) => `${p}: ${serie[i].natural} natural, ${serie[i].gestionada} con artificial`).join("; "));
    const x = d3.scalePoint(PERIODOS, [m.izq + 30, ancho - m.der - 20]);
    const maximo = Math.max(200, d3.max(serie, d => d.gestionada_p90));
    const y = d3.scaleLinear([0, maximo], [alto - m.abajo, m.arriba]).nice();

    svg.append("g").attr("transform", `translate(${m.izq},0)`).call(g => ejeY(g, y, ancho - m.der - m.izq));
    svg.append("g").selectAll("text").data(PERIODOS).join("text").attr("x", x).attr("y", alto - 8).attr("text-anchor", "middle")
      .style("font-size", movil ? "12px" : null).text(d => d);

    [["gestionada", COLOR.artificial, "Con nieve artificial"], ["natural", COLOR.natural, "Solo nieve natural"]].forEach(([k, color, nombre]) => {
      svg.append("path").datum(serie).attr("fill", color).attr("fill-opacity", .17)
        .attr("d", d3.area().x((d, i) => x(PERIODOS[i])).y0(d => y(d[k + "_p10"])).y1(d => y(d[k + "_p90"])));
      svg.append("path").datum(serie).attr("fill", "none").attr("stroke", color).attr("stroke-width", 3)
        .attr("d", d3.line().x((d, i) => x(PERIODOS[i])).y(d => y(d[k])));
      svg.append("g").selectAll("circle").data(serie).join("circle").attr("cx", (d, i) => x(PERIODOS[i])).attr("cy", d => y(d[k]))
        .attr("r", 5.5).attr("fill", color).attr("stroke", "#0d3355").attr("stroke-width", 2);
      svg.append("g").selectAll("text").data(serie).join("text").attr("class", "fuerte").attr("text-anchor", "middle")
        .attr("x", (d, i) => x(PERIODOS[i])).attr("y", d => y(d[k]) - 13).style("font-size", "16px").text(d => d[k]);
      if (!movil) svg.append("text").attr("class", "fuerte").attr("x", ancho - m.der - 2).attr("y", y(serie[3][k]) + 5).text(nombre);
    });
    svg.append("line").attr("class", "umbral").attr("x1", m.izq).attr("x2", ancho - m.der).attr("y1", y(MINIMO)).attr("y2", y(MINIMO));
    svg.append("text").attr("x", m.izq + 4).attr("y", y(MINIMO) + 17).text("Mínimo: 100 días");
    if (movil) leyendaMovil(caja);
  }
  function leyendaMovil(caja) {
    caja.append("div").attr("class", "leyenda").attr("id", "leyenda-ficha");
    leyenda("#leyenda-ficha", [["Solo nieve natural", COLOR.natural], ["Con nieve artificial", COLOR.artificial]]);
  }

  elegirEstacion(conNombre.find(d => d.nombre === "Baqueira-Beret").id);
  alRedimensionar(pintar);
}
