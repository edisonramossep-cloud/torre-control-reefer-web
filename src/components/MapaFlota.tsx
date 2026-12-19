// Mapa de la flota (Leaflet + OpenStreetMap). Buques coloreados por semáforo.
import { useEffect, useState } from 'react';
import { CircleMarker, GeoJSON, MapContainer, Pane, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { CONTINENTES } from './continentes';
import type { LatLngBoundsExpression } from 'leaflet';
import type { EvaluacionEmbarque } from '../domain/motor';
import type { Coordenada, MercadoAlternativo } from '../domain/tipos';
import { distanciaMn } from '../domain/fechas';
import { COLOR_SEMAFORO } from './Semaforo';
import { fmtFecha } from './formato';

/** Divide la ruta en tramo recorrido y tramo pendiente según la distancia navegada. */
function dividirRuta(ruta: Coordenada[], recorrida: number, posicion: Coordenada): [Coordenada[], Coordenada[]] {
  const hecho: Coordenada[] = [];
  const pendientes: Coordenada[] = [];
  let pasado = true;
  let distAcum = 0;
  for (let k = 0; k < ruta.length; k++) {
    if (k > 0) distAcum += distanciaMn(ruta[k - 1], ruta[k]);
    if (pasado && distAcum <= recorrida) hecho.push(ruta[k]);
    else {
      if (pasado) {
        hecho.push(posicion);
        pendientes.push(posicion);
        pasado = false;
      }
      pendientes.push(ruta[k]);
    }
  }
  if (pasado) hecho.push(posicion);
  return [hecho, pendientes];
}

function Encuadre({ limites }: { limites: LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    // Espera a que el contenedor tenga su tamaño final antes de encuadrar.
    const t = setTimeout(() => {
      map.invalidateSize();
      map.fitBounds(limites, { padding: [24, 24] });
    }, 60);
    return () => clearTimeout(t);
    // Solo al montar o al cambiar la selección.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, JSON.stringify(limites)]);
  return null;
}

interface Props {
  embarques: EvaluacionEmbarque[];
  seleccionado?: string;
  onSeleccionar?: (id: string) => void;
  mercados?: MercadoAlternativo[];
  alto?: string;
}

export function MapaFlota({ embarques, seleccionado, onSeleccionar, mercados = [], alto = 'h-[420px]' }: Props) {
  // Si los tiles de OpenStreetMap no cargan, se dibujan los continentes incluidos en la app.
  const [sinTiles, setSinTiles] = useState(false);
  const visibles = seleccionado ? embarques.filter((e) => e.embarque.id === seleccionado) : embarques;
  const puntos = visibles.flatMap((e) => e.embarque.ruta);
  const limites: LatLngBoundsExpression = puntos.length
    ? [
        [Math.min(...puntos.map((p) => p[0])), Math.min(...puntos.map((p) => p[1]))],
        [Math.max(...puntos.map((p) => p[0])), Math.max(...puntos.map((p) => p[1]))],
      ]
    : [[-40, -250], [40, 0]];

  return (
    <div className={`relative overflow-hidden rounded-lg ring-1 ring-slate-200 ${alto}`}>
      <MapContainer center={[0, -160]} zoom={2} minZoom={1} scrollWheelZoom={false} className="h-full w-full" worldCopyJump={false}>
        <TileLayer
          attribution='&copy; colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          opacity={sinTiles ? 0 : 1}
          eventHandlers={{ tileerror: () => setSinTiles(true) }}
        />
        {/* Panel propio (z-index 250): sobre los tiles y bajo las rutas (400). */}
        <Pane name="continentes" style={{ zIndex: 250 }}>
          {sinTiles && (
            <GeoJSON data={CONTINENTES} interactive={false} style={{ stroke: false, fillColor: '#f1efe6', fillOpacity: 1 }} />
          )}
        </Pane>
        <Encuadre limites={limites} />
        {embarques.map((ev) => {
          const color = COLOR_SEMAFORO[ev.semaforo];
          const [hecho, pendiente] = dividirRuta(ev.embarque.ruta, ev.nav.distanciaRecorridaMn, ev.nav.coordenada);
          const sel = ev.embarque.id === seleccionado;
          const atenuado = !!seleccionado && !sel;
          return (
            <span key={ev.embarque.id}>
              <Polyline positions={hecho} pathOptions={{ color, weight: sel ? 4 : 2.5, opacity: atenuado ? 0.25 : 0.9 }} />
              <Polyline positions={pendiente} pathOptions={{ color, weight: 2, opacity: atenuado ? 0.15 : 0.6, dashArray: '6 6' }} />
              <CircleMarker
                center={ev.nav.coordenada}
                radius={sel ? 11 : 8}
                pathOptions={{ color: '#ffffff', weight: 2, fillColor: color, fillOpacity: atenuado ? 0.4 : 1 }}
                eventHandlers={{ click: () => onSeleccionar?.(ev.embarque.id) }}
              >
                <Tooltip direction="top" offset={[0, -8]} permanent={sel || ev.semaforo === 'rojo' || ev.semaforo === 'negro' || ev.nav.estado === 'detenido'}>
                  <div className="text-xs">
                    <strong>{ev.embarque.buque}</strong> · {ev.semaforo.toUpperCase()}
                    <br />
                    {ev.nav.estado} · ETA {fmtFecha(ev.eta.etaCalculada, false)}
                  </div>
                </Tooltip>
              </CircleMarker>
            </span>
          );
        })}
        {mercados.map((m) => (
          <CircleMarker key={m.id} center={m.coordenada} radius={5} pathOptions={{ color: '#6d28d9', weight: 2, fillColor: '#ede9fe', fillOpacity: 1 }}>
            <Tooltip direction="right">Alternativa: {m.puerto} ({m.precioRelativoPct} % precio)</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded bg-white/90 px-2 py-1 text-[11px] text-slate-700 shadow">
        ● verde ▲ amarillo ◆ rojo ✖ negro · línea continua: recorrido · discontinua: pendiente
      </div>
    </div>
  );
}
