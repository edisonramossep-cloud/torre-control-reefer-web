// Módulo de decisión: comparador de opciones cuantificadas en USD con punto de no retorno.
import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../state/AppContext';
import { mejorOpcion, opcionesRedestino } from '../domain/decision';
import { NOMBRE_ROL } from '../domain/evidencia';
import { gravedadSemaforo } from '../domain/vidaUtil';
import { Kpi, Supuesto, Tarjeta, Vacio } from '../components/ui';
import { BadgeSemaforo } from '../components/Semaforo';
import { CuentaRegresiva } from '../components/CuentaRegresiva';
import { TarjetaOpcion } from '../components/TarjetaOpcion';
import { fmtDias, fmtFecha, fmtUsd, fmtUsdCorto } from '../components/formato';
import { dec } from '../domain/fechas';

export default function Decision() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { flota, datos, ahora, config, decisiones, registrarDecision } = useApp();

  const candidatos = useMemo(
    () =>
      flota
        ? [...flota.embarques.filter((e) => e.activo)].sort(
            (a, b) => Number(b.requiereDecision) - Number(a.requiereDecision) || gravedadSemaforo(b.semaforo) - gravedadSemaforo(a.semaforo),
          )
        : [],
    [flota],
  );
  if (!flota) return null;
  const ev = flota.embarques.find((e) => e.embarque.id === id) ?? candidatos[0];
  if (!ev) return <Vacio>No hay embarques en tránsito.</Vacio>;

  const emb = ev.embarque;
  const mejor = mejorOpcion(ev.opciones);
  const decEmb = decisiones.filter((d) => d.embarqueId === emb.id && d.fecha <= ahora.toISOString());
  const ctxRedestinos = ev.opciones.length && ev.finVidaPeor
    ? opcionesRedestino({
        ahora, valorTotalUsd: ev.valorTotalUsd, nContenedores: ev.contenedores.length, finVidaUtil: ev.finVidaPeor,
        diasNavegacionRestante: ev.eta.diasNavegacionRestante, detenido: ev.nav.estado === 'detenido', inicioEvento: ev.inicioEvento,
        diasMinimosComercializacion: config.diasMinimosComercializacion, poliza: ev.poliza,
        mercados: (datos?.mercados ?? []).filter((m) => m.region === emb.regionDestino), params: config.decision,
      }).sort((a, b) => b.netoUsd - a.netoUsd)
    : [];
  const grafico = ev.opciones
    .filter((o) => !o.complementaria)
    .map((o) => ({ nombre: o.titulo.replace(' a otro buque / puerto de refugio', '').replace('Redestinar a ', '→ '), neto: Math.max(0, o.netoUsd), vigente: o.vigente }));
  const perdidaSinAccion = ev.valorTotalUsd;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Módulo de decisión</h1>
          <p className="text-slate-600">Opciones cuantificadas en USD, con su fecha límite (punto de no retorno) y supuestos visibles.</p>
        </div>
        <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold" value={emb.id} onChange={(e) => navegar(`/decision/${e.target.value}`)} aria-label="Embarque">
          {candidatos.map((c) => (
            <option key={c.embarque.id} value={c.embarque.id}>
              {c.requiereDecision ? '🚨 ' : ''}{c.embarque.buque} — {c.semaforo.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {!ev.requiereDecision && (
        <div className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900 ring-1 ring-sky-200">
          ℹ {emb.buque} no está detenido ni en ROJO/NEGRO: el comparador se muestra a modo preventivo. Se activa automáticamente cuando hay una detención o el semáforo pasa a ROJO.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-900 p-4 text-white">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-3 text-xl font-bold">
            <Link to={`/embarque/${emb.id}`} className="hover:underline">{emb.buque}</Link> <BadgeSemaforo s={ev.semaforo} /> <span className="text-sm uppercase text-slate-300">{ev.nav.estado}</span>
          </div>
          <div className="text-sm text-slate-300">
            {ev.contenedores.length} contenedores · {fmtUsd(ev.valorTotalUsd)} FOB · ETA calculada {fmtFecha(ev.eta.etaCalculada)} · fin de vida útil {fmtFecha(ev.finVidaPeor, false)} · margen {fmtDias(ev.margenDias)}
          </div>
        </div>
        <div className="rounded-lg bg-white p-3 text-slate-900">
          <div className="text-xs font-bold uppercase text-red-700">Próximo punto de no retorno</div>
          {ev.proximoPnr ? (
            <>
              <div className="text-sm font-semibold">{ev.proximoPnr.titulo}</div>
              <CuentaRegresiva limite={ev.proximoPnr.puntoNoRetorno} grande />
            </>
          ) : (
            <div className="text-lg font-bold text-slate-900">⛔ Ya no quedan alternativas vigentes</div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi etiqueta="Mejor opción vigente" valor={<span className="text-lg">{mejor ? mejor.titulo : 'Ninguna'}</span>} detalle={mejor ? `neto ${fmtUsdCorto(mejor.netoUsd)}` : 'pérdida probable total'} tono={mejor ? 'normal' : 'critico'} />
        <Kpi etiqueta="Pérdida si no se actúa" valor={fmtUsdCorto(perdidaSinAccion)} detalle="si la fruta llega fuera de vida útil" tono="critico" />
        <Kpi etiqueta="Diferencia a favor de decidir" valor={fmtUsdCorto(mejor ? mejor.netoUsd : 0)} detalle="vs. pérdida total" />
        <Kpi etiqueta="Seguro" valor={<span className="text-lg">{ev.poliza?.excluyeRetraso ? '⚠ Excluye retraso' : '✔ Cubre demora'}</span>} detalle={ev.poliza ? `${ev.poliza.aseguradora} · aviso ${ev.poliza.plazoAvisoHoras} h` : 'sin póliza'} tono={ev.poliza?.excluyeRetraso ? 'alerta' : 'normal'} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {ev.opciones.map((o) => (
          <TarjetaOpcion
            key={o.id + (o.mercado?.id ?? '')}
            o={o}
            mejor={mejor === o}
            registrada={decEmb.some((d) => d.opcionId === o.id && d.titulo === o.titulo)}
            onRegistrar={(justificacion) =>
              registrarDecision({
                embarqueId: emb.id, opcionId: o.id, titulo: o.titulo, justificacion,
                usdRecuperables: o.usdRecuperables, netoUsd: o.netoUsd, puntoNoRetorno: o.puntoNoRetorno?.toISOString() ?? null,
              })
            }
          />
        ))}
        <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-300">
          <div className="font-bold">📚 Lección Kriti Rex (1991)</div>
          Tras la falla del motor se ofreció un buque de reemplazo; se esperó la reparación y la carga de plátanos se perdió por completo.
          <strong> Sin una fecha límite de decisión, esperar es lo que destruye el valor.</strong> Fije el punto de no retorno y ejecute el plan B si se alcanza.
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Tarjeta titulo="USD netos estimados por opción">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={grafico} layout="vertical" margin={{ left: 20, right: 70 }}>
                <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" tickFormatter={(v) => fmtUsdCorto(v)} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="nombre" width={150} tick={{ fontSize: 12, fill: '#334155' }} />
                <Tooltip formatter={(v: number) => [fmtUsd(v), 'Neto']} cursor={{ fill: '#f1f5f9' }} />
                <Bar dataKey="neto" radius={[0, 4, 4, 0]} barSize={22}>
                  {grafico.map((g) => <Cell key={g.nombre} fill={g.vigente ? '#0369a1' : '#cbd5e1'} />)}
                  <LabelList dataKey="neto" position="right" formatter={(v: number) => (v > 0 ? fmtUsdCorto(v) : 'vencida')} style={{ fontSize: 11, fill: '#334155' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-500">Barras grises = opciones cuyo punto de no retorno ya pasó. Valores esperados con supuestos <Supuesto />.</p>
        </Tarjeta>
        <Tarjeta titulo="Mercados alternativos evaluados">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="py-1.5">Puerto</th><th>Δ días</th><th>Precio rel.</th><th>Costo desvío</th><th className="text-right">Neto</th><th className="text-right">PNR</th></tr></thead>
            <tbody>
              {ctxRedestinos.map((o) => (
                <tr key={o.mercado!.id} className={`border-b border-slate-100 ${o.vigente ? '' : 'text-slate-400'}`}>
                  <td className="py-1.5 font-semibold">{o.mercado!.puerto} <span className="text-xs font-normal text-slate-500">{o.mercado!.pais}</span></td>
                  <td className="tabular-nums">{o.mercado!.diasTransitoDelta > 0 ? '+' : ''}{o.mercado!.diasTransitoDelta}</td>
                  <td className="tabular-nums">{o.mercado!.precioRelativoPct} %</td>
                  <td className="tabular-nums">{fmtUsd(o.mercado!.costoDesvioUsdPorContenedor)}/cont.</td>
                  <td className="text-right tabular-nums">{o.vigente ? fmtUsdCorto(o.netoUsd) : 'vencida'}</td>
                  <td className="text-right text-xs tabular-nums">{fmtFecha(o.puntoNoRetorno)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">
            Navegación restante: {dec(ev.eta.diasNavegacionRestante)} días. {ev.nav.estado === 'detenido' && 'Con el buque detenido, redestinar exige además remolque/transbordo.'}
          </p>
        </Tarjeta>
      </div>

      <Tarjeta titulo="Decisiones registradas">
        {!decEmb.length ? (
          <Vacio>Aún no se registra una decisión para este embarque.</Vacio>
        ) : (
          <ul className="divide-y divide-slate-100">
            {decEmb.map((d) => (
              <li key={d.id} className="py-2 text-sm">
                <strong>{fmtFecha(d.fecha)} UTC</strong> · {NOMBRE_ROL[d.rol]} decidió <strong>{d.titulo}</strong> (neto estimado {fmtUsd(d.netoUsd)})
                {d.justificacion && <div className="text-slate-600">“{d.justificacion}”</div>}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}
