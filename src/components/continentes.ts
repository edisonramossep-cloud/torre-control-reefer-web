// Contorno de continentes (Natural Earth 1:110m, vía world-atlas) incluido en la app.
// Se usa como fondo del mapa cuando no cargan los tiles de OpenStreetMap
// (sin Internet, o en visores que bloquean imágenes externas).
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';
import tierra from 'world-atlas/land-110m.json';

/** Desenrolla un anillo que cruza el antimeridiano: si entre dos puntos seguidos la longitud salta más de 180°, suma o resta 360°. */
function continuo(anillo: Position[]): Position[] {
  let ajuste = 0;
  let previa = anillo[0]?.[0] ?? 0;
  return anillo.map(([lng, lat]) => {
    if (lng + ajuste - previa > 180) ajuste -= 360;
    else if (lng + ajuste - previa < -180) ajuste += 360;
    previa = lng + ajuste;
    return [previa, lat];
  });
}

const desplazar = (c: Position[][], dLng: number) => c.map((anillo) => continuo(anillo).map(([lng, lat]) => [lng + dLng, lat]));

function moverGeometria(g: Geometry, dLng: number): Geometry {
  if (g.type === 'Polygon') return { ...g, coordinates: desplazar(g.coordinates, dLng) };
  if (g.type === 'MultiPolygon')
    return {
      ...g,
      // Se excluye la Antártida: en proyección Mercator se extiende al infinito y deja artefactos.
      coordinates: g.coordinates.filter((p) => Math.max(...p[0].map(([, lat]) => lat)) > -60).map((p) => desplazar(p, dLng)),
    };
  return g;
}

const topo = tierra as unknown as Topology<{ land: GeometryCollection }>;
const base = feature(topo, topo.objects.land) as unknown as FeatureCollection;

/** Tres copias del mundo (+360°, original y −360°): las rutas transpacíficas usan longitudes menores a −180° y los anillos desenrollados pueden quedar fuera de [−180, 180]. */
export const CONTINENTES: FeatureCollection = {
  type: 'FeatureCollection',
  features: [360, 0, -360].flatMap((d) => base.features.map((f): Feature => ({ ...f, geometry: moverGeometria(f.geometry, d) }))),
};
