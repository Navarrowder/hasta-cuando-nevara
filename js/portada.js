// Portada: cada estación es una línea de su base a su cima.
// Ordenadas de menor a mayor y otra vez a menor, cada zona parece una montaña.

const ZONAS = ["Resto de la península", "Pirineos", "Alpes", "Europa central y resto", "Sur y Balcanes", "Países nórdicos"];

function iniciarPortada() {
  const estado = { escenario: "altas", periodo: "1986-2005" };
  radiosEmisiones("#controles-portada", estado.escenario, v => { estado.escenario = v; colorear(); });
  radiosPeriodo("#controles-portada", estado.periodo, v => { estado.periodo = v; colorear(); });

  let lineas;
  const claseDe = d => clase(valores(d.id, estado.escenario, estado.periodo));

  function dibujar() {
    const caja = d3.select("#perfil").html("");
    const ancho = caja.node().clientWidth - 48, alto = Math.max(300, caja.node().clientHeight);
    const movil = ancho < 700;
    const m = { arriba: 26, abajo: movil ? 60 : 34, izq: 62 };
    const svg = caja.append("svg").attr("viewBox", [0, 0, ancho, alto]).attr("role", "img")
      .attr("aria-label", "Perfil de las estaciones por zonas y altitud, coloreadas según si tienen nieve suficiente.");

    const visibles = estaciones.filter(d => d.km >= (movil ? 30 : 10));
    const grupos = ZONAS.map(z => {
      const orden = visibles.filter(d => d.macrorregion === z).sort((a, b) => a.cota_max - b.cota_max);
      const izquierda = orden.filter((d, i) => i % 2 === 0), derecha = orden.filter((d, i) => i % 2).reverse();
      return { zona: z, lista: izquierda.concat(derecha) };
    });
    const hueco = movil ? 6 : 44;
    const paso = (ancho - m.izq - hueco * ZONAS.length) / visibles.length;
    const y = d3.scaleLinear([0, 4000], [alto - m.abajo, m.arriba]);

    svg.append("g").attr("transform", `translate(${m.izq},0)`)
      .call(g => ejeY(g, y, ancho - m.izq, 4)).selectAll("text").text(d => num(d) + (d === 3000 ? " m" : ""));

    let x = m.izq + hueco / 2;
    grupos.forEach((g, i) => {
      g.x0 = x;
      g.lista.forEach(d => { d.x = x; x += paso; });
      g.x1 = x; x += hueco;
    });
    const orden = grupos.flatMap(g => g.lista);

    svg.append("g").selectAll("rect").data(orden).join("rect") // la montaña, hasta la base
      .attr("x", d => d.x).attr("width", paso + .3)
      .attr("y", d => y(d.cota_min)).attr("height", d => y(0) - y(d.cota_min))
      .attr("fill", "#1d5280");
    lineas = svg.append("g").selectAll("rect").data(orden).join("rect") // las pistas
      .attr("x", d => d.x).attr("width", Math.max(.6, paso * .82))
      .attr("y", d => y(d.cota_max)).attr("height", d => y(d.cota_min) - y(d.cota_max));

    svg.append("g").selectAll("text").data(grupos).join("text").attr("class", "fuerte")
      .attr("text-anchor", "middle").attr("x", g => Math.max(m.izq + 30, Math.min(ancho - 28, (g.x0 + g.x1) / 2)))
      .attr("y", (g, i) => alto - m.abajo + 20 + (movil ? (i % 3) * 15 : 0)) // en el móvil, escalonados
      .text(g => ({ "Resto de la península": "Península", "Europa central y resto": "Europa central", "Países nórdicos": movil ? "Nórdicos" : "Países nórdicos" })[g.zona] || g.zona);

    if (!movil) { // tres nombres para situarse
      [["Baqueira-Beret", 3000], ["Tignes - Val d'Isère", 3950], ["Sierra Nevada", 3600]].forEach(([n, cota]) => {
        const d = orden.find(e => e.nombre === n);
        if (!d) return;
        svg.append("line").attr("x1", d.x + paso / 2).attr("x2", d.x + paso / 2)
          .attr("y1", y(d.cota_max) - 3).attr("y2", y(cota) + 4).attr("stroke", "#c3d8e9");
        svg.append("text").attr("x", d.x).attr("y", y(cota)).attr("text-anchor", n.startsWith("Tignes") ? "end" : "middle").attr("dx", n.startsWith("Tignes") ? -6 : 0).text(n.split(" -")[0].replace("-Beret", ""));
      });
    }

    // Una zona transparente busca la línea más cercana al ratón (son muy finas)
    const cerca = ev => d3.least(orden, d => Math.abs(d.x + paso / 2 - d3.pointer(ev, svg.node())[0]));
    svg.append("rect").attr("x", m.izq).attr("width", ancho - m.izq).attr("height", alto - m.abajo)
      .attr("fill", "transparent").style("cursor", "pointer")
      .on("mousemove", ev => { const d = cerca(ev); mostrarEtiqueta(ev, d, valores(d.id, estado.escenario, estado.periodo)); })
      .on("mouseleave", ocultarEtiqueta)
      .on("click", ev => { elegirEstacion(cerca(ev).id); document.getElementById("ficha").scrollIntoView(); });

    lineas.attr("fill", d => COLOR[claseDe(d)]);
  }

  function colorear() {
    lineas.transition().duration(DURACION).attr("fill", d => COLOR[claseDe(d)]);
    recuento("#recuento-portada", estaciones.map(claseDe));
  }

  recuento("#recuento-portada", estaciones.map(claseDe));
  dibujar();
  alRedimensionar(dibujar);
}
