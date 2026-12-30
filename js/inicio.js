// Carga los datos una sola vez y después dibuja cada sección
cargarDatos().then(() => {
  iniciarPortada();
  iniciarFicha();
  iniciarHistoria();
  iniciarArtificial();
  iniciarNavidad();
  iniciarExplorador();
}).catch(error => {
  console.error(error);
  document.querySelector(".pie-grafico").textContent =
    "No se han podido cargar los datos. Si has abierto el archivo directamente, usa un servidor local (ver README).";
});
