# ¿Hasta cuándo nevará?

Estaciones de esquí y cambio climático en Europa.

Práctica (Parte II) de Visualización de datos (M2.859), Máster Universitario en Ciencia de Datos, UOC. Autor: Jose Navarro Jamain.

La web responde a una pregunta: qué estaciones de esquí europeas seguirán teniendo nieve suficiente a mediados de siglo y cuánto dependerán de la nieve artificial.

**Ver la web:** https://navarrowder.github.io/hasta-cuando-nevara/

## Verla en local

No hay que instalar nada más que un servidor web local. Con Python:

```
python -m http.server 8000
```

Después se abre `http://localhost:8000`. Si se abre `index.html` con doble clic no funciona, porque el navegador no deja leer los CSV.

## Contenido

| Carpeta | Qué hay |
| --- | --- |
| `index.html`, `css/`, `js/` | La página. Un archivo de JavaScript por sección |
| `datos/estaciones.csv` | Una fila por estación (3.319) |
| `datos/clima.csv` | Una fila por estación, escenario y periodo (23.233) |
| `datos/mapa_europa.json` | Mapa base |
| `scripts/preparar_datos.py` | Limpieza y cruce de las fuentes |
| `lib/`, `fuentes/` | D3 7 y la tipografía Barlow, incluidas para que funcione sin conexión |

## Cómo se han preparado los datos

1. Se filtran las estaciones alpinas y se asigna cada una a su región NUTS-3 (versión 2016) con sus coordenadas: 3.814 estaciones.
2. Se quitan los duplicados (mismo nombre a menos de unos 3 km): 3.694.
3. Se descartan las que no tienen cotas o las tienen mal: 3.426.
4. A cada estación se le asigna el tramo de 100 m de Copernicus más cercano a su cota media. Si queda a más de 300 m, se descarta: 3.319.
5. La web usa las 3.139 que están operativas. Las abandonadas solo se usan para comprobar una hipótesis.

Reglas usadas:

- **Nieve natural suficiente:** 100 días o más al año con al menos 30 cm de nieve natural.
- **Solo con nieve artificial:** no llega con nieve natural, pero sí con nieve gestionada.
- **Ni con nieve artificial:** no llega de ninguna de las dos formas.
- **Macrorregiones:** agrupación propia por código NUTS-3. Está en la función `macrorregion` del script.

## Volver a generar los datos

Los archivos originales no se incluyen por tamaño. Hay que descargarlos y dejarlos así:

```
datos_origen/ski_areas.csv        OpenSkiMap
datos_origen/nuts3_2016.json      NUTS-3 2016 en GeoJSON (github.com/eurostat/Nuts2json)
datos_origen/copernicus/*.nc      Copernicus, versión 1.0, climatologías
```

```
pip install -r scripts/requirements.txt
python scripts/preparar_datos.py
```

## Fuentes y licencias

- **OpenSkiMap / OpenSkiData** (copia del 16/11/2026): Data from OpenSkiData / OpenSkiMap.org, © OpenStreetMap contributors (ODbL), Skimap.org, Who's On First, © Mapterhorn. Las tablas de `datos/` derivan de esta base y se comparten también con licencia [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Copernicus Climate Change Service (C3S)**, Mountain tourism meteorological and snow indicators for Europe from 1950 to 2100, CC-BY, DOI [10.24381/cds.2fe6a082](https://doi.org/10.24381/cds.2fe6a082). Contiene información modificada del Servicio de Cambio Climático de Copernicus. Ni la Comisión Europea ni el ECMWF son responsables del uso que se haga de ella.
- **Regiones NUTS-3:** © EuroGeographics para los límites administrativos, Eurostat GISCO.
- **Mapa base:** Natural Earth, dominio público.
- **D3** (licencia ISC) y **Barlow** (SIL Open Font License).
- **Código propio:** licencia MIT (ver `LICENSE`).

## Limitaciones

Los valores son simulaciones por región y altitud, no medidas en cada estación. La nieve gestionada supone unos cañones estándar. Los escenarios (RCP4.5 y RCP8.5) son anteriores a los SSP actuales. La web no predice cierres.
