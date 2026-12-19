import { dec } from '../domain/fechas';
// Detalle de embarque: ruta, línea de tiempo, contenedores con semáforo y telemetría.
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import { aFecha, minFecha } from '../domain/fechas';
import { gravedadSemaforo } from '../domain/vidaUtil';
import { Kpi, Supuesto, Tarjeta, Vacio } from '../components/ui';
import { BadgeSemaforo } from '../components/Semaforo';
import { MapaFlota } from '../components/MapaFlota';
import { LineaTiempo } from '../components/LineaTiempo';
import { GraficoTelemetria } from '../components/GraficoTelemetria';
import { hitosEmbarque } from '../components/hitos';
import { fmtDias, fmtFecha, fmtUsd, fmtUsdCorto } from '../components/formato';

export default function DetalleEmbarque() {
  const { id } = useParams();
  const { flota, ahora, config } = useApp();
  const ev = flota?.embarques.find((e) => e.embarque.id === id);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const contenedores = useMemo(
    () => (ev ? [...ev.contenedores].sort((a, b) => gravedadSemaforo(b.semaforo) - gravedadSemaforo(a.semaforo) || (a.margenDias ?? -99) - (b.margenDias ?? -99)) : []),
    [ev],
  );
  if (!flota) return null;
  if (!ev) return <Vacio>Embarque no encontrado. <Link className="text-sky-800 underline" to="/">Volver</Link></Vacio>;

  const emb = ev.embarque;
  const contSel = contenedores.find((c) => c.contenedor.id === seleccion) ?? contenedores[0];
  const zarpe = aFecha(emb.fechaZarpe);
  const finSerie = minFecha(ahora, ev.nav.fechaArribo ?? ahora);
  const disc = ev.activo && ev.discrepanciaHoras > config.discrepanciaEtaHoras;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="text-sm text-sky-800 hover:underline">← Panel general</Link>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold">
            {emb.buque} <BadgeSemaforo s={ev.semaforo} grande />
            <span className="rounded bg-slate-200 px-2 py-0.5 text-sm font-semibold uppercase text-slate-700">{ev.nav.estado}</span>
          </h1>
          <div className="text-slate-600">
            {emb.naviera}{emb.imo ? ` · IMO ${emb.imo}` : ''} · {emb.puertoOrigen} → {emb.puertoDestino} · zarpe {fmtFecha(emb.fechaZarpe)} UTC
          </div>
          {emb.notas && <div className="mt-1 text-sm italic text-slate-500">{emb.notas}</div>}
        </div>
        <div className="flex gap-2">
          {ev.requiereDecision && <Link to={`/decision/${emb.id}`} className="rounded-lg bg-red-600 px-4 py-2 font-bold text-white hover:bg-red-700">Módulo de decisión →</Link>}
          {ev.activacionProtocolo && <Link to={`/protocolo/${emb.id}`} className="rounded-lg bg-white px-4 py-2 font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50">Protocolo</Link>}
        </div>
      </div>

      {ev.nav.detencionActual && (
        <div className="rounded-lg bg-red-50 p-3 text-red-900 ring-1 ring-red-300">
          ⚓ <strong>{ev.nav.detencionActual.descripcion}</strong> desde {fmtFecha(ev.nav.detencionActual.inicio)} UTC.
          La ETA calculada supone la reanudación el {fmtFecha(ev.eta.reanudacionSupuesta)} ({config.diasReparacionSupuestos} días de reparación<Supuesto />).
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi etiqueta="Margen de riesgo" valor={fmtDias(ev.margenDias)} detalle="fin vida útil − ETA calculada" tono={gravedadSemaforo(ev.semaforo) >= 2 ? 'critico' : ev.semaforo === 'amarillo' ? 'alerta' : 'normal'} />
        <Kpi etiqueta="ETA calculada" valor={<span className="text-xl">{fmtFecha(ev.eta.etaCalculada)}</span>} detalle={`por posición y velocidad (${dec(ev.nav.velocidadActualNudos, 1)} kn)`} tono={disc ? 'critico' : 'normal'} />
        <Kpi etiqueta="ETA naviera" valor={<span className="text-xl">{fmtFecha(ev.etaNaviera)}</span>} detalle={disc ? `⚠ difiere ${dec((ev.discrepanciaHoras / 24), 1)} días` : 'coincide (< 24 h)'} tono={disc ? 'alerta' : 'normal'} />
        <Kpi etiqueta="Fin de vida útil (peor)" valor={<span className="text-xl">{fmtFecha(ev.finVidaPeor, false)}</span>} detalle="contenedor más comprometido" />
        <Kpi etiqueta="Valor FOB / en riesgo" valor={fmtUsdCorto(ev.valorTotalUsd)} detalle={`${fmtUsdCorto(ev.valorEnRiesgoUsd)} en riesgo`} tono={ev.valorEnRiesgoUsd ? 'alerta' : 'normal'} />
      </div>

      <Tarjeta titulo="Línea de tiempo">
        <LineaTiempo hitos={hitosEmbarque(ev, ahora)} />
      </Tarjeta>

      <div className="grid gap-4 xl:grid-cols-2">
        <Tarjeta titulo="Ruta y posición">
          <MapaFlota embarques={[ev]} seleccionado={emb.id} alto="h-[380px]" />
          <div className="mt-2 text-sm text-slate-600">
            Recorrido {Math.round(ev.nav.distanciaRecorridaMn).toLocaleString('es-CL')} de {Math.round(ev.nav.distanciaTotalMn).toLocaleString('es-CL')} millas náuticas
            · posición {ev.nav.coordenada[0].toFixed(2)}°, {(((ev.nav.coordenada[1] + 540) % 360) - 180).toFixed(2)}°
          </div>
        </Tarjeta>
        <Tarjeta titulo="Telemetría del contenedor">
          {contSel && ahora >= zarpe ? (
            <GraficoTelemetria
              contenedorId={contSel.contenedor.id}
              producto={contSel.contenedor.producto}
              desde={zarpe}
              hasta={finSerie}
              eventos={ev.inicioEvento ? [{ fecha: ev.inicioEvento, etiqueta: 'Falla' }] : []}
            />
          ) : (
            <Vacio>El embarque aún no zarpa.</Vacio>
          )}
        </Tarjeta>
      </div>

      <Tarjeta titulo={`Contenedores (${contenedores.length})`} accion={<span className="text-xs text-slate-500">Haga clic en una fila para ver su telemetría</span>}>
        <div className="max-h-[460px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-2">Contenedor</th><th className="pr-2">Producto</th><th className="pr-2 text-right">Cajas</th>
                <th className="pr-2">Cosecha</th><th className="pr-2 text-right">Vida útil</th><th className="pr-2 text-right">Restante</th>
                <th className="pr-2 text-right">Margen</th><th className="pr-2">Semáforo</th><th className="pr-2">Última lectura</th>
                <th className="pr-2 text-right">Valor FOB</th><th>Importador</th>
              </tr>
            </thead>
            <tbody>
              {contenedores.map((c) => {
                const r = config.rangoTemperatura[c.contenedor.producto];
                return (
                  <tr key={c.contenedor.id} onClick={() => setSeleccion(c.contenedor.id)}
                    className={`cursor-pointer border-b border-slate-100 ${contSel?.contenedor.id === c.contenedor.id ? 'bg-sky-50' : 'hover:bg-slate-50'}`}>
                    <td className="py-1.5 pr-2 font-mono text-xs">{c.contenedor.id}</td>
                    <td className="pr-2">{c.contenedor.producto === 'cereza' ? '🍒 Cereza' : '🫐 Arándano'}</td>
                    <td className="pr-2 text-right tabular-nums">{c.contenedor.cajas.toLocaleString('es-CL')}</td>
                    <td className="pr-2 tabular-nums">{c.contenedor.fechaCosecha ? fmtFecha(c.contenedor.fechaCosecha, false) : <span className="font-bold text-red-700">FALTA</span>}</td>
                    <td className="pr-2 text-right tabular-nums">{c.vidaUtilDias} d{c.vidaUtilSupuesta && <Supuesto>sup.</Supuesto>}</td>
                    <td className="pr-2 text-right tabular-nums">{fmtDias(c.vidaRestanteDias)}</td>
                    <td className="pr-2 text-right tabular-nums">{fmtDias(c.margenDias)}</td>
                    <td className="pr-2"><BadgeSemaforo s={c.semaforo} /></td>
                    <td className="pr-2 text-xs">
                      {c.ultimaLectura ? (
                        <span className={c.temperaturaFueraRango ? 'font-bold text-red-700' : ''}>
                          {dec(c.ultimaLectura.temperaturaC, 1)} °C {c.temperaturaFueraRango && `(fuera de ${r.min}–${r.max})`}
                          {c.ultimaLectura.energia === 'sin_energia' && <span className="ml-1 font-bold text-red-700">⚡ sin energía</span>}
                        </span>
                      ) : '—'}
                      {c.sinSenal && <div className="font-bold text-orange-700">📡 sin señal {isFinite(c.horasSinSenal) ? `${dec(c.horasSinSenal, 0)} h` : ''}</div>}
                    </td>
                    <td className="pr-2 text-right tabular-nums">{c.contenedor.valorFobUsd != null ? fmtUsd(c.contenedor.valorFobUsd) : <span className="font-bold text-red-700">FALTA</span>}</td>
                    <td className="text-xs">{c.contenedor.importador}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </div>
  );
}
