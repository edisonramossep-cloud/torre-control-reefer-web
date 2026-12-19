// Modo demo: reproduce la línea de tiempo del caso Saltoro con un reloj simulado.
import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AHORA_POR_DEFECTO, useApp } from '../state/AppContext';
import { evaluarFlota } from '../domain/motor';
import { mejorOpcion } from '../domain/decision';
import { aFecha, dec, diasEntre, horasEntre, sumarHoras } from '../domain/fechas';
import { Boton, Kpi, Tarjeta } from '../components/ui';
import { BadgeSemaforo } from '../components/Semaforo';
import { MapaFlota } from '../components/MapaFlota';
import { LineaTiempo } from '../components/LineaTiempo';
import { hitosEmbarque } from '../components/hitos';
import { CuentaRegresiva } from '../components/CuentaRegresiva';
import { fmtDias, fmtFecha, fmtUsdCorto } from '../components/formato';

const ID = 'EMB-SAL-01';

export default function ModoDemo() {
  const { flota, datos, config, ahora, setAhora, reproduciendo, setReproduciendo, velocidad, setVelocidad, decisiones } = useApp();
  const emb = datos?.embarques.find((e) => e.id === ID);
  const ev = flota?.embarques.find((e) => e.embarque.id === ID);

  // Momentos clave del caso.
  const zarpe = emb ? aFecha(emb.fechaZarpe) : new Date();
  const falla = emb ? aFecha(emb.eventos[0].inicio) : new Date();
  const deteccion = sumarHoras(falla, 2); // latencia AIS
  const avisoNaviera = emb ? aFecha(emb.etasNaviera[1].fecha) : new Date();
  const arriboReal = emb?.arriboReal ? aFecha(emb.arriboReal) : new Date();

  // Evaluación en el "momento de decisión" (24 h después de la detección) para la comparación final.
  const momentoDecision = useMemo(() => sumarHoras(deteccion, 24), [deteccion.getTime()]);
  const evalDecision = useMemo(
    () => (datos ? evaluarFlota(datos, momentoDecision, config).embarques.find((e) => e.embarque.id === ID) : undefined),
    [datos, config, momentoDecision],
  );
  const mejorEnDecision = evalDecision ? mejorOpcion(evalDecision.opciones) : null;
  const decisionUsuario = decisiones.filter((d) => d.embarqueId === ID && d.opcionId !== 'seguro' && d.fecha <= ahora.toISOString()).slice(-1)[0];
  const pnrTransbordo = evalDecision?.opciones.find((o) => o.id === 'transbordo')?.puntoNoRetorno ?? null;

  // Pausa automática al detectar la falla (para narrar en clase).
  const previo = useRef(ahora);
  useEffect(() => {
    if (reproduciendo && previo.current < deteccion && ahora >= deteccion) {
      setReproduciendo(false);
      setAhora(deteccion);
    }
    if (reproduciendo && ahora >= sumarHoras(arriboReal, 6)) setReproduciendo(false);
    previo.current = ahora;
  }, [ahora, reproduciendo, deteccion, arriboReal, setAhora, setReproduciendo]);

  if (!flota || !emb || !ev) return null;

  // Día de viaje en días calendario (27-dic = día 0; 13-ene = día 17).
  const diaViaje = Math.max(0, Math.floor(ahora.getTime() / 864e5) - Math.floor(zarpe.getTime() / 864e5));
  const ir = (f: Date) => { setReproduciendo(false); setAhora(f); };
  const fase = (() => {
    if (ahora < zarpe) return { t: 'Antes del zarpe', d: 'Pulse "Reproducir desde el zarpe".', c: 'bg-slate-100' };
    if (ahora < deteccion) return { t: `Día ${Math.floor(diaViaje)}: navegación normal`, d: 'El Maersk Saltoro navega a velocidad de servicio. Margen de vida útil holgado: todo en VERDE. (El sistema solo alerta la concentración del 34 % del valor en un buque.)', c: 'bg-emerald-50 ring-emerald-300' };
    if (ahora < avisoNaviera) return { t: 'Día 17: falla del motor principal', d: 'El AIS muestra velocidad ≈ 0. En ~2 h el sistema detecta la detención, recalcula la ETA (discrepancia con la naviera), pasa el semáforo a AMARILLO, activa el protocolo y abre el módulo de decisión con el punto de no retorno de cada alternativa.', c: 'bg-amber-50 ring-amber-300' };
    if (pnrTransbordo && ahora < pnrTransbordo) return { t: 'La naviera recién actualiza su ETA', d: `La naviera publica una nueva ETA ${dec(diasEntre(deteccion, avisoNaviera))} días después de que el sistema detectara la discrepancia. Aún hay tiempo para el transbordo.`, c: 'bg-amber-50 ring-amber-300' };
    if (ev.semaforo === 'amarillo') return { t: 'Se cerró la ventana de transbordo', d: 'Pasó el punto de no retorno del transbordo. Quedan la venta anticipada y esperar la reparación, con un riesgo creciente.', c: 'bg-orange-50 ring-orange-300' };
    if (ev.semaforo === 'rojo') return { t: 'Semáforo ROJO', d: 'Sin reparación a la vista, la ETA calculada se acerca al fin de la vida útil. Las últimas alternativas vencen.', c: 'bg-red-50 ring-red-300' };
    if (ahora < arriboReal) return { t: 'Semáforo NEGRO: la ETA supera la vida útil', d: 'Cualquier llegada a Nansha será con fruta fuera de su vida comercial. Esperar destruyó el valor (como en el Kriti Rex, 1991).', c: 'bg-gray-900 text-white ring-gray-900' };
    return { t: 'Arribo a Nansha (17-feb, 52 días)', d: 'La aduana china rechaza la carga por inocuidad. Los reefers funcionaron todo el viaje: el problema fue el TIEMPO y la falta de una decisión oportuna.', c: 'bg-gray-900 text-white ring-gray-900' };
  })();

  const usdConSistema = decisionUsuario ? decisionUsuario.netoUsd : mejorEnDecision?.netoUsd ?? 0;
  const btnHito = 'rounded-lg bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-slate-300 hover:bg-slate-50';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">▶ Modo demo: reproducir el caso Saltoro</h1>
          <p className="text-slate-600">San Antonio → Nansha · zarpe 27-dic-2024 · 1.353 reefers de cereza (~US$ 120 M en total; aquí, los 40 contenedores de nuestra exportadora).</p>
        </div>
        <Boton variante="secundario" onClick={() => { setReproduciendo(false); setAhora(AHORA_POR_DEFECTO); }}>Salir del modo demo (reloj normal)</Boton>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-900 p-3 text-white">
        <Boton onClick={() => { setAhora(zarpe); setReproduciendo(true); }}>⏮ Reproducir desde el zarpe</Boton>
        <Boton variante="secundario" onClick={() => setReproduciendo(!reproduciendo)}>{reproduciendo ? '❚❚ Pausa' : '▶ Continuar'}</Boton>
        <label className="flex items-center gap-2 text-sm">Velocidad
          <select className="rounded bg-white px-2 py-1.5 text-slate-900" value={velocidad} onChange={(e) => setVelocidad(Number(e.target.value))}>
            {[6, 12, 24, 48].map((v) => <option key={v} value={v}>{v} h por segundo</option>)}
          </select>
        </label>
        <Boton variante="peligro" onClick={() => ir(deteccion)}>⚡ Falla del motor principal (día 17)</Boton>
        <span className="ml-auto font-mono text-lg">Día {diaViaje} de viaje · {fmtFecha(ahora)} UTC</span>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="self-center text-sm font-semibold text-slate-600">Saltar a:</span>
        <button className={btnHito} onClick={() => ir(sumarHoras(zarpe, 1))}>Día 0 · zarpe</button>
        <button className={btnHito} onClick={() => ir(sumarHoras(falla, -12))}>Día 16 · antes de la falla</button>
        <button className={btnHito} onClick={() => ir(deteccion)}>Día 17 · detección</button>
        <button className={btnHito} onClick={() => ir(sumarHoras(avisoNaviera, 1))}>Aviso tardío de la naviera</button>
        {pnrTransbordo && <button className={btnHito} onClick={() => ir(sumarHoras(pnrTransbordo, 1))}>PNR transbordo vencido</button>}
        <button className={btnHito} onClick={() => ir(new Date('2025-01-22T12:00:00Z'))}>Semáforo ROJO</button>
        <button className={btnHito} onClick={() => ir(new Date('2025-01-25T12:00:00Z'))}>Semáforo NEGRO</button>
        <button className={btnHito} onClick={() => ir(sumarHoras(arriboReal, 1))}>Arribo real (día 52)</button>
      </div>

      <div className={`rounded-xl p-4 ring-1 ${fase.c}`}>
        <div className="text-xl font-bold">{fase.t}</div>
        <p className="mt-1">{fase.d}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="flex flex-col items-center justify-center rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <div className="text-xs font-semibold uppercase text-slate-500">Semáforo</div>
          <div className="mt-2"><BadgeSemaforo s={ev.semaforo} grande /></div>
          <div className="mt-1 text-sm uppercase text-slate-600">{ev.nav.estado}</div>
        </div>
        <Kpi etiqueta="Margen de vida útil" valor={fmtDias(ev.margenDias)} detalle="fin vida útil − ETA calculada" tono={ev.semaforo === 'verde' ? 'normal' : ev.semaforo === 'amarillo' ? 'alerta' : 'critico'} />
        <Kpi etiqueta="ETA calculada (sistema)" valor={<span className="text-xl">{fmtFecha(ev.eta.etaCalculada)}</span>} detalle="posición + velocidad AIS" />
        <Kpi etiqueta="ETA de la naviera" valor={<span className="text-xl">{fmtFecha(ev.etaNaviera)}</span>} detalle={ev.discrepanciaHoras > config.discrepanciaEtaHoras ? `⚠ difiere ${dec(ev.discrepanciaHoras / 24)} días` : 'coincide'} tono={ev.discrepanciaHoras > config.discrepanciaEtaHoras ? 'alerta' : 'normal'} />
        <Kpi etiqueta="USD en juego" valor={fmtUsdCorto(ev.valorTotalUsd)} detalle={`${fmtUsdCorto(ev.valorEnRiesgoUsd)} en riesgo`} tono={ev.valorEnRiesgoUsd ? 'critico' : 'normal'} />
      </div>

      <Tarjeta titulo="Línea de tiempo">
        <LineaTiempo hitos={[...hitosEmbarque(ev, ahora), ...(ev.nav.estado === 'arribado' ? [] : [{ fecha: arriboReal, etiqueta: 'Arribo real (caso)', color: '#4b5563' }])]} />
      </Tarjeta>

      <div className="grid gap-4 xl:grid-cols-2">
        <Tarjeta titulo="Posición del buque">
          <MapaFlota embarques={[ev]} seleccionado={ID} alto="h-[360px]" mercados={ev.requiereDecision ? datos!.mercados.filter((m) => m.region === 'asia') : []} />
        </Tarjeta>
        <Tarjeta titulo="Opciones y punto de no retorno" accion={ev.requiereDecision && <Link to={`/decision/${ID}`} className="text-sm font-semibold text-sky-800 hover:underline">Abrir módulo de decisión →</Link>}>
          {!ev.requiereDecision && !ev.inicioEvento ? (
            <div className="rounded-lg bg-emerald-50 p-6 text-center text-emerald-900">Sin contingencia: el módulo de decisión se activa automáticamente ante una detención o un semáforo ROJO.</div>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="py-1.5">Opción</th><th className="text-right">Neto USD</th><th className="text-right">Tiempo restante</th></tr></thead>
              <tbody>
                {ev.opciones.map((o) => (
                  <tr key={o.titulo} className={`border-b border-slate-100 ${o.vigente ? '' : 'text-slate-400'}`}>
                    <td className="py-2 font-semibold">{o.titulo}{o.advertencia && o.id === 'seguro' && <div className="text-xs font-normal text-red-700">⚠ la póliza excluye el retraso</div>}</td>
                    <td className="text-right tabular-nums">{o.vigente ? fmtUsdCorto(o.netoUsd) : '—'}</td>
                    <td className="text-right"><CuentaRegresiva limite={o.puntoNoRetorno} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Tarjeta>
      </div>

      <Tarjeta titulo="Comparación final: sin sistema vs. con sistema" className="ring-2 ring-sky-700">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-gray-900 p-4 text-white">
            <div className="text-lg font-bold">❌ Sin sistema (lo que ocurrió)</div>
            <ul className="mt-2 space-y-1.5 text-sm">
              <li>• Se depende del aviso de la naviera: nueva ETA el <strong>{fmtFecha(avisoNaviera)}</strong>, {dec(horasEntre(falla, avisoNaviera) / 24)} días después de la falla, y aún optimista.</li>
              <li>• No hay fecha límite de decisión: se espera la reparación (22 días a la deriva).</li>
              <li>• Arribo a los <strong>52 días</strong> (vs. 23-25 de un viaje express), fruta fuera de vida útil.</li>
              <li>• La póliza excluye el retraso: el seguro no compensa.</li>
            </ul>
            <div className="mt-3 rounded-lg bg-white/10 p-3 text-center">
              <div className="text-xs uppercase text-slate-300">Resultado para la exportadora</div>
              <div className="text-3xl font-bold text-red-400">− {fmtUsdCorto(ev.valorTotalUsd)}</div>
              <div className="text-xs text-slate-300">pérdida total (carga rechazada en destino)</div>
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-300">
            <div className="text-lg font-bold text-emerald-900">✔ Con la torre de control</div>
            <ul className="mt-2 space-y-1.5 text-sm text-emerald-950">
              <li>• Detección por AIS el <strong>{fmtFecha(deteccion)}</strong>: <strong>{dec(horasEntre(deteccion, avisoNaviera) / 24)} días antes</strong> que el aviso de la naviera y <strong>{dec(diasEntre(deteccion, arriboReal), 0)} días antes</strong> del arribo real.</li>
              <li>• Protocolo activado: aviso a la aseguradora en plazo, plazo de reparación por escrito y evidencia.</li>
              <li>• Punto de no retorno del transbordo: <strong>{fmtFecha(pnrTransbordo)}</strong> ({pnrTransbordo ? dec(diasEntre(deteccion, pnrTransbordo)) : '—'} días para decidir).</li>
              <li>• {decisionUsuario ? <>Decisión registrada: <strong>{decisionUsuario.titulo}</strong>.</> : <>Mejor opción a las 24 h de la detección: <strong>{mejorEnDecision?.titulo ?? '—'}</strong> (registre su decisión en el módulo para usarla aquí).</>}</li>
            </ul>
            <div className="mt-3 rounded-lg bg-white p-3 text-center ring-1 ring-emerald-200">
              <div className="text-xs uppercase text-slate-500">USD potencialmente recuperables</div>
              <div className="text-3xl font-bold text-emerald-700">+ {fmtUsdCorto(usdConSistema)}</div>
              <div className="text-xs text-slate-500">{ev.valorTotalUsd ? dec((usdConSistema / ev.valorTotalUsd) * 100, 0) : 0} % del valor FOB · estimación con supuestos visibles</div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">Cifras simuladas con fines académicos. El valor recuperable depende de los supuestos (Configuración) y de ejecutar la opción antes de su punto de no retorno.</p>
      </Tarjeta>
    </div>
  );
}
