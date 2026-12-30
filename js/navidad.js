// Navidad: 14 cuadros por estación y periodo

function iniciarNavidad() {
  let escenario = "altas";
  const nombres = ["Tignes - Val d'Isère", "Baqueira-Beret", "Grandvalira", "Piau-Engaly", "Formigal", "Sierra Nevada", "Valdelinares"];
  const lista = nombres.map(n => estaciones.find(d => d.nombre === n));
  radiosEmisiones("#controles-navidad", escenario, v => { escenario = v; pintar(); });
  d3.select(".navidad thead").append("tr").selectAll("th").data(["Estación", ...PERIODOS]).join("th").attr("scope", "col").text(d => d);

  function pintar() {
    const tr = d3.select(".navidad tbody").html("").selectAll("tr").data(lista).join("tr");
    tr.append("th").attr("scope", "row").text(d => d.nombre.split(" -")[0].replace("-Beret", ""));
    const td = tr.selectAll("td").data(d => PERIODOS.map(p => valores(d.id, escenario, p))).join("td");
    td.append("span").attr("class", "solo-lector").text(v => `${v.navidad_natural} días con nieve natural y ${v.navidad_gestionada} con artificial, de 14`);
    td.append("div").attr("class", "dias").attr("aria-hidden", "true").selectAll("i")
      .data(v => d3.range(14).map(i => i < v.navidad_natural ? "n" : i < v.navidad_gestionada ? "a" : ""))
      .join("i").attr("class", c => c);
    const parte = p => d3.mean(estaciones, d => valores(d.id, escenario, p).navidad_gestionada >= 14 ? 1 : 0);
    d3.select("#lectura-navidad").text(`En toda Europa, el ${pct(parte(PERIODOS[0]))} de las estaciones podía cubrir los 14 días con ayuda de cañones. Con emisiones ${escenario} serían el ${pct(parte(PERIODOS[2]))} en 2041-2060 y el ${pct(parte(PERIODOS[3]))} en 2081-2100.`);
  }
  pintar();
}
