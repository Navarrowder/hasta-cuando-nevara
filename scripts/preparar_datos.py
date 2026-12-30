"""
Práctica (Parte II) · Visualización de datos · Jose Navarro Jamain
Prepara los datos de la web: cruza las estaciones de OpenSkiMap con los
indicadores de nieve de Copernicus a través de la región NUTS-3 y la altitud.

Uso:  python scripts/preparar_datos.py
Entrada:  datos_origen/   Salida:  datos/
"""
import glob
import json
import os
import re

import numpy as np
import pandas as pd
import xarray as xr
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

ORIGEN = "datos_origen"

# ---------- 1. Copernicus: de NetCDF a una tabla (región, altitud) ----------
def leer_copernicus():
    tabla = None
    for f in sorted(glob.glob(f"{ORIGEN}/copernicus/*.nc")):
        m = re.match(r"(.+)_(HISTORICAL|RCP45|RCP4\.5|RCP85|RCP8\.5)_(Q\d+)_(\d{4}-\d{4})",
                     os.path.basename(f), re.I)
        variable, escenario, q, periodo = m.groups()
        escenario = {"H": "hist", "4": "45", "8": "85"}[escenario.upper().replace("RCP", "")[0]]
        ds = xr.open_dataset(f)
        nombre = [v for v in ds.data_vars if v not in ("LAT", "LON", "NUTS3_ID", "ZS")][0]
        col = pd.DataFrame({
            "nuts3": [s.decode().strip() for s in ds.NUTS3_ID.values],
            "z": ds.ZS.values.astype(int),
            f"{variable}|{q.upper()}|{escenario}|{periodo}": ds[nombre].values.squeeze(),
        }).drop_duplicates(["nuts3", "z"]).set_index(["nuts3", "z"])
        if tabla is None:
            tabla = col
            geo = pd.DataFrame({"nuts3": [s.decode().strip() for s in ds.NUTS3_ID.values],
                                "lat": ds.LAT.values, "lon": ds.LON.values}).drop_duplicates("nuts3")
        else:
            tabla = tabla.join(col)
    tabla = tabla.copy()
    return tabla.sort_index(), geo.set_index("nuts3")

# ---------- 2. Estaciones: filtro, limpieza y duplicados ----------
ISO = {"Greece": "EL", "United Kingdom": "UK", "Austria": "AT", "Switzerland": "CH",
       "Czechia": "CZ", "Germany": "DE", "Denmark": "DK", "Estonia": "EE", "Spain": "ES",
       "Finland": "FI", "France": "FR", "Croatia": "HR", "Hungary": "HU", "Ireland": "IE",
       "Iceland": "IS", "Italy": "IT", "Lithuania": "LT", "Latvia": "LV", "Montenegro": "ME",
       "North Macedonia": "MK", "Netherlands": "NL", "Norway": "NO", "Poland": "PL",
       "Portugal": "PT", "Romania": "RO", "Serbia": "RS", "Sweden": "SE", "Slovenia": "SI",
       "Slovakia": "SK", "Turkey": "TR", "Bulgaria": "BG", "Belgium": "BE", "Albania": "AL"}

def leer_estaciones():
    e = pd.read_csv(f"{ORIGEN}/ski_areas.csv")
    return e[e.has_downhill == "yes"].copy()

def asignar_region(e, centros):
    """Región NUTS-3 (2016) que contiene la coordenada de cada estación.
    Si la estación está pegada a una frontera, se da prioridad a su propio país."""
    g = json.load(open(f"{ORIGEN}/nuts3_2016.json"))
    ids = [f["properties"]["id"] for f in g["features"]]
    geoms = [shape(f["geometry"]).buffer(0) for f in g["features"]]
    arbol = STRtree(geoms)
    res = []
    for lat, lng, paises in zip(e.lat, e.lng, e.countries.fillna("")):
        paises = paises.split(";")
        if paises[0] == "Andorra":
            res.append("AD000")
            continue
        p = Point(lng, lat)
        cerca = sorted((geoms[i].distance(p), ids[i]) for i in arbol.query(p.buffer(0.04)))
        cerca = [c for c in cerca if c[0] < 0.04]
        propias = [c for c in cerca if c[1][:2] in [ISO.get(x) for x in paises]]
        r = (propias or cerca or [(0, None)])[0][1]
        if r == "NO060":               # Copernicus usa las dos provincias antiguas
            r = min(("NO061", "NO062"),
                    key=lambda k: (centros.lat[k] - lat) ** 2 + (centros.lon[k] - lng) ** 2)
        res.append(r)
    return res

def quitar_duplicados(e):
    """Mismo nombre a menos de unos 3 km: se queda la ficha con más km de pista."""
    e = e.sort_values(["downhill_distance_km", "lift_count"], ascending=False, na_position="last")
    fuera = []
    for _, g in e[e.name.notna()].groupby("name"):
        vistos = []
        for i, f in g.iterrows():
            if any(abs(f.lat - a) < 0.03 and abs(f.lng - b) < 0.04 for a, b in vistos):
                fuera.append(i)
            else:
                vistos.append((f.lat, f.lng))
    return e.drop(index=fuera).sort_index()

# ---------- 3. Etiquetas legibles ----------
PAISES = {"AD": "Andorra", "AT": "Austria", "BE": "Bélgica", "BG": "Bulgaria", "CH": "Suiza",
          "CZ": "Chequia", "DE": "Alemania", "DK": "Dinamarca", "EE": "Estonia", "EL": "Grecia",
          "ES": "España", "FI": "Finlandia", "FR": "Francia", "HR": "Croacia", "HU": "Hungría",
          "IE": "Irlanda", "IS": "Islandia", "IT": "Italia", "LT": "Lituania", "LV": "Letonia",
          "ME": "Montenegro", "MK": "Macedonia del Norte", "NL": "Países Bajos", "NO": "Noruega",
          "PL": "Polonia", "PT": "Portugal", "RO": "Rumanía", "RS": "Serbia", "SE": "Suecia",
          "SI": "Eslovenia", "SK": "Eslovaquia", "TR": "Turquía", "UK": "Reino Unido", "AL": "Albania",
          "LI": "Liechtenstein", "LU": "Luxemburgo", "CY": "Chipre", "MT": "Malta"}
PIRINEOS = {"AD000", "ES511", "ES512", "ES513", "ES241", "FRJ15", "FRJ26", "FRJ21", "FRI15"}
ALPES_FR = {"FRK24", "FRK27", "FRK28", "FRL01", "FRL02", "FRL03"}

def macrorregion(n):
    """Agrupación propia por código NUTS-3 (ver README)."""
    if n in PIRINEOS:
        return "Pirineos"
    if n[:2] in ("ES", "PT"):
        return "Resto de la península"
    if n[:2] in ("NO", "SE", "FI", "IS"):
        return "Países nórdicos"
    if n[:2] in ("AT", "CH", "SI", "LI") or n[:4] in ("ITC1", "ITC2", "ITC3", "ITC4", "ITH1", "ITH2",
                                                "ITH3", "ITH4", "DE21", "DE27") or n in ALPES_FR:
        return "Alpes"
    if n[:2] in ("IT", "BG", "EL", "RS", "HR", "ME", "MK", "TR", "AL", "CY"):
        return "Sur y Balcanes"
    return "Europa central y resto"

PREFIJOS = (r"^(Estaci[oó]n?|Estació)( Invernal)?( y de Montaña| i muntanya)?( de Esquí| d['e] ?esquí| de esquí| de muntanya)?"
            r"( y Montaña| i muntanya)?( de| del)? ")

def limpiar_nombre(n):
    if not isinstance(n, str) or not n.strip():
        return "Sin nombre"
    partes = [p.strip() for p in re.split(r"[;,]", n) if p.strip()]
    latinas = [p for p in partes if re.search("[A-Za-z]", p)]
    n = (latinas or partes)[0]
    n = {"GrandValira": "Grandvalira", "Estació d'Esquí Baqueira-Beret": "Baqueira-Beret",
         "Ordino-Arcalis": "Ordino-Arcalís", "Aramón Cerler": "Cerler", "Astun": "Astún",
         "Candanchu": "Candanchú"}.get(n, n)
    return re.sub(PREFIJOS, "", n) or n

# ---------- 4. Cruce y métricas propias ----------
PERIODOS = [("historico", "hist", "1986-2005")] + [
    (nombre, cod, p) for nombre, cod in (("moderadas", "45"), ("altas", "85"))
    for p in ("2021-2040", "2041-2060", "2081-2100")]

def cruzar(e, cop):
    bandas = {n: np.array(sorted(g)) for n, g in
              cop.index.to_frame(index=False).groupby("nuts3").z}
    media = (e.min_elevation_m + e.max_elevation_m) / 2
    tramo = [bandas[n][np.abs(bandas[n] - z).argmin()] for n, z in zip(e.nuts3, media)]
    e["cota_media"] = media.round().astype(int)
    e["tramo"] = tramo
    lejos = (e.cota_media - e.tramo).abs() > 300
    print("Descartadas por quedar a más de 300 m del tramo disponible:", lejos.sum())
    e = e[~lejos].copy()

    filas = []
    clave = pd.MultiIndex.from_arrays([e.nuts3, e.tramo])
    for escenario, cod, periodo in PERIODOS:
        v = lambda var, q="Q50": cop[f"{var}|{q}|{cod}|{periodo}"].reindex(clave).values
        ns = cop[f"sd-days-30-NS|Q50|{cod}|{periodo}"]
        cota = ns[ns >= 100].reset_index().groupby("nuts3").z.min()   # cota de fiabilidad
        filas.append(pd.DataFrame({
            "id": e.id.values, "escenario": escenario, "periodo": periodo,
            "natural": v("sd-days-30-NS").round(), "natural_p10": v("sd-days-30-NS", "Q10").round(),
            "natural_p90": v("sd-days-30-NS", "Q90").round(),
            "gestionada": v("sd-days-30-MS").round(), "gestionada_p10": v("sd-days-30-MS", "Q10").round(),
            "gestionada_p90": v("sd-days-30-MS", "Q90").round(),
            "navidad_natural": v("sd-days-Xmas-NS").round(), "navidad_gestionada": v("sd-days-Xmas-MS").round(),
            "nieve_producir": v("mm-prod").round(), "horas_frio": v("wbt-2-hrs").round(),
            "precipitacion": v("precipitation-amount-winter").round(),
            "pct_nieve": (v("snowfall-amount-winter") / v("precipitation-amount-winter") * 100).round(1),
            "temp_invierno": (v("tas-winter") - 273.15).round(1),
            "cota_fiable": e.nuts3.map(cota).values,
        }))
    return e, pd.concat(filas)

if __name__ == "__main__":
    cop, centros = leer_copernicus()
    e = leer_estaciones()
    e["nuts3"] = asignar_region(e, centros)
    e = e[e.nuts3.isin(set(cop.index.get_level_values(0)))]
    print("Estaciones alpinas en regiones con datos:", len(e))
    e = quitar_duplicados(e)
    print("Sin duplicados:", len(e))
    e = e[(e.min_elevation_m >= 0) & (e.max_elevation_m > e.min_elevation_m)].copy()
    print("Con cotas válidas:", len(e))

    # identificador corto y estable para enlazar las dos tablas
    e = e.sort_values("id")
    e["id_openskimap"] = e.id
    e["id"] = range(1, len(e) + 1)
    e, clima = cruzar(e, cop)

    e["nombre"] = e.name.map(limpiar_nombre)
    e["pais"] = e.nuts3.str[:2].map(PAISES)
    e["macrorregion"] = e.nuts3.map(macrorregion)
    e["estado"] = e.status.map({"operating": "operativa", "abandoned": "abandonada",
                                "disused": "en desuso", "proposed": "proyecto",
                                "never_opened": "no abierta"}).fillna("desconocido")
    e["km"] = e.downhill_distance_km
    est = e.rename(columns={"min_elevation_m": "cota_min", "max_elevation_m": "cota_max",
                            "lift_count": "remontes"})[
        ["id", "nombre", "pais", "macrorregion", "nuts3", "estado", "lat", "lng", "cota_min",
         "cota_max", "cota_media", "tramo", "km", "remontes", "id_openskimap"]]
    est = est.astype({"cota_min": int, "cota_max": int, "remontes": "Int64", "km": "Int64"})
    est["lat"] = est.lat.round(4)
    est["lng"] = est.lng.round(4)

    enteras = [c for c in clima.columns if c not in ("id", "escenario", "periodo", "pct_nieve", "temp_invierno")]
    clima = clima.astype({c: "Int64" for c in enteras})

    os.makedirs("datos", exist_ok=True)
    est.to_csv("datos/estaciones.csv", index=False)
    clima.to_csv("datos/clima.csv", index=False)
    print("estaciones.csv:", len(est), "filas ·", (est.estado == "operativa").sum(), "operativas")
    print("clima.csv:", len(clima), "filas")
