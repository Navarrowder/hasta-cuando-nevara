// Nieve artificial: cuánto alarga la temporada y qué cuesta

function iniciarArtificial() {
  let zona = "Pirineos", escenario = "altas";
  const zonas = ["Toda Europa", ...ZONAS.filter(z => z !== "Resto de la península"), "Resto de la península"];
  d3.select("#zona").on("change", function () { zona = this.value; pintar(); })
    .selectAll("option").data(zonas).join("option").attr("value", d => d).property("selected", d => d === zona).text(d => d);
  radiosEmisiones("#controles-artificial", escenario, v => { escenario = v; pintar(); });
  leyenda("#leyenda-artificial", [["Solo nieve natural", COLOR.natural], ["Con nieve artificial", COLOR.artificial]]);

  function pintar() {
    const lista = zona === "Toda Europa" ? estaciones : estaciones.filter(d => d.macrorregion === zona);
    const campos = ["natural", "gestionada", "nieve_producir", "horas_frio", "pct_nieve", "precipitacion"];
    const datos = PERIODOS.map(p => {
      const fila = { p };
      campos.forEach(c => { fila[c] = d3.median(lista, d => valores(d.id, escenario, p)[c]); });
      return fila;
    });
    barras(datos);
    d3.select("#minis").html("");
    mini(datos, "horas_frio", "Horas con frío suficiente para fabricar nieve", v => num(v) + " h", 1000);
    mini(datos, "nieve_producir", "Nieve que habría que fabricar por temporada", v => num(v) + " kg/m²", 450);
    mini(datos, "pct_nieve", "Parte de la precipitación que cae como nieve", v => num(v) + " %", 100);
    const [a, , b] = datos;
    const cambio = a.nieve_producir <= b.nieve_producir ? "más" : "menos";
    d3.select("#lectura-artificial").text(`${zona}: entre 1986-2005 y 2041-2060, la temporada con cañones pasa de ${num(a.gestionada)} a ${num(b.gestionada)} días. ` +
      `Habría que fabricar ${cambio} nieve (${num(b.nieve_producir)} frente a ${num(a.nieve_producir)} kg/m²) con un ${pct(1 - b.horas_frio / a.horas_frio)} menos de horas de frío.`);
  }

  function barras(datos) {
    const caja = d3.select("#barras").html("");
    const ancho = caja.node().clientWidth, alto = 360, m = { arriba: 24, abajo: 34, izq: 42 };
    const svg = caja.append("svg").attr("viewBox", [0, 0, ancho, alto]).attr("role", "img")
      .attr("aria-label", "Días de nieve natural y con artificial. " + datos.map(d => `${d.p}: ${num(d.natural)} y ${num(d.gestionada)}`).join("; "));
    const x = d3.scaleBand(PERIODOS, [m.izq, ancho]).padding(.28), y = d3.scaleLinear([0, 230], [alto - m.abajo, m.arriba]);
    svg.append("g").attr("transform", `translate(${m.izq},0)`).call(g => ejeY(g, y, ancho - m.izq));
    const g = svg.append("g").selectAll("g").data(datos).join("g").attr("transform", d => `translate(${x(d.p)},0)`);
    const w = x.bandwidth() / 2;
    ["natural", "gestionada"].forEach((c, i) => {
      g.append("rect").attr("x", i * w + (i ? 1 : 0)).attr("width", w - 1).attr("y", d => y(d[c])).attr("height", d => y(0) - y(d[c]))
        .attr("fill", i ? COLOR.artificial : COLOR.natural).attr("rx", 2);
      g.append("text").attr("class", "fuerte").attr("x", i * w + w / 2).attr("y", d => y(d[c]) - 7).attr("text-anchor", "middle").text(d => num(d[c]));
    });
    g.append("text").attr("x", w).attr("y", alto - 10).attr("text-anchor", "middle").style("font-size", ancho < 450 ? "12px" : null).text(d => d.p);
    svg.append("line").attr("class", "umbral").attr("x1", m.izq).attr("x2", ancho).attr("y1", y(MINIMO)).attr("y2", y(MINIMO));
  }

  function mini(datos, campo, titulo, formato, maximo) {
    const caja = d3.select("#minis").append("div").attr("class", "mini");
    caja.append("p").text(titulo);
    const ancho = caja.node().clientWidth, fila = 25;
    const svg = caja.append("svg").attr("viewBox", [0, 0, ancho, fila * 4]).attr("role", "img")
      .attr("aria-label", titulo + ". " + datos.map(d => `${d.p}: ${formato(d[campo])}`).join("; "));
    const x = d3.scaleLinear([0, Math.max(maximo, d3.max(datos, d => d[campo]))], [0, ancho - 180]);
    const g = svg.selectAll("g").data(datos).join("g").attr("transform", (d, i) => `translate(0,${i * fila})`);
    g.append("text").attr("y", 16).text(d => d.p);
    g.append("rect").attr("x", 84).attr("y", 3).attr("height", 17).attr("rx", 2).attr("width", d => x(d[campo])).attr("fill", "#8fb0cb");
    g.append("text").attr("class", "fuerte").attr("x", d => 92 + x(d[campo])).attr("y", 16).text(d => formato(d[campo]));
  }

  pintar();
  alRedimensionar(pintar);
}
