// Vista de Gerencia/Finanzas: USD expuestos, concentración por buque, seguros y evidencia.
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../state/AppContext';
import { Kpi, Tarjeta, Vacio } from '../components/ui';
import { BadgeSemaforo } from '../components/Semaforo';
import { CuentaRegresiva } from '../components/CuentaRegresiva';
import { fmtUsd, fmtUsdCorto } from '../components/formato';
import { dec, sumarHoras } from '../domain/fechas';

export default function Exposicion() {
  const { flota, config, datos } = useApp();
  if (!flota || !datos) return null;
  const porImportador = Object.entries(flota.exposicion.porImportador)
    .map(([nombre, usd]) => ({ nombre: nombre.replace(' (ficticio)', ''), usd }))
    .sort((a, b) => b.usd - a.usd);
  const conc = flota.concentracion.map((c) => ({ ...c, etiqueta: c.buque }));
  const max = conc[0];
  const enTransito = flota.embarques.filter((e) => e.activo).reduce((s, e) => s + e.valorTotalUsd, 0);
  const contingencias = flota.embarques.filter((e) => e.inicioEvento && e.poliza);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Exposición financiera y seguros</h1>
        <p className="text-slate-600">USD en riesgo, concentración por buque, cobertura de las pólizas y evidencia para reclamos.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi etiqueta="Valor de la temporada" valor={fmtUsdCorto(flota.valorTemporadaUsd)} detalle={`${fmtUsdCorto(enTransito)} en tránsito`} />
        <Kpi etiqueta="USD expuestos" valor={fmtUsdCorto(flota.exposicion.totalUsd)} detalle={`${enTransito ? dec((flota.exposicion.totalUsd / enTransito) * 100, 0) : 0} % de lo que está en tránsito`} tono={flota.exposicion.totalUsd ? 'critico' : 'normal'} />
        <Kpi etiqueta="Mayor concentración" valor={max ? `${dec(max.porcentaje, 0)} %` : '—'} detalle={max ? `${max.buque} (máx. ${config.concentracionMaxPct} %)` : ''} tono={max?.excede ? 'alerta' : 'normal'} />
        <Kpi etiqueta="Pólizas que excluyen retraso" valor={`${datos.polizas.filter((p) => p.excluyeRetraso).length} de ${datos.polizas.length}`} detalle="riesgo de reclamo rechazado" tono="alerta" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Tarjeta titulo="USD expuestos por importador">
          {!porImportador.length ? <Vacio>Sin exposición en este momento.</Vacio> : (
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={porImportador} layout="vertical" margin={{ left: 10, right: 80 }}>
                  <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" tickFormatter={fmtUsdCorto} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis type="category" dataKey="nombre" width={190} tick={{ fontSize: 12, fill: '#334155' }} />
                  <Tooltip formatter={(v: number) => [fmtUsd(v), 'Expuesto']} cursor={{ fill: '#f1f5f9' }} />
                  <Bar dataKey="usd" fill="#b91c1c" radius={[0, 4, 4, 0]} barSize={22}>
                    <LabelList dataKey="usd" position="right" formatter={fmtUsdCorto} style={{ fontSize: 11, fill: '#334155' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Tarjeta>
        <Tarjeta titulo={`Concentración del valor de la temporada por buque (umbral ${config.concentracionMaxPct} %)`}>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={conc} layout="vertical" margin={{ left: 10, right: 60 }}>
                <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, (m: number) => Math.max(40, Math.ceil(m / 10) * 10)]} tickFormatter={(v) => `${v} %`} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="etiqueta" width={130} tick={{ fontSize: 12, fill: '#334155' }} />
                <Tooltip formatter={(v: number) => [`${dec(v)} %`, 'Participación']} cursor={{ fill: '#f1f5f9' }} />
                <ReferenceLine x={config.concentracionMaxPct} stroke="#dc2626" strokeDasharray="4 3" label={{ value: `máx. ${config.concentracionMaxPct} %`, fill: '#991b1b', fontSize: 11, position: 'top' }} />
                <Bar dataKey="porcentaje" fill="#0369a1" radius={[0, 4, 4, 0]} barSize={20}>
                  <LabelList dataKey="porcentaje" position="right" formatter={(v: number) => `${dec(v)} %`} style={{ fontSize: 11, fill: '#334155' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {max?.excede && <p className="mt-1 text-sm font-semibold text-amber-800">⚠ {max.buque} concentra el {dec(max.porcentaje, 0)} % del valor: un solo incidente compromete {fmtUsdCorto(max.valorUsd)}. Recomendación: repartir los embarques en más buques/naviera.</p>}
        </Tarjeta>
      </div>

      <Tarjeta titulo="Exposición por embarque y cobertura del seguro">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Buque</th><th className="pr-3">Semáforo</th><th className="pr-3 text-right">Valor FOB</th><th className="pr-3 text-right">En riesgo</th>
              <th className="pr-3">Aseguradora / cobertura</th><th className="pr-3">¿Excluye retraso?</th><th>Plazo de aviso</th>
            </tr></thead>
            <tbody>
              {flota.embarques.map((ev) => (
                <tr key={ev.embarque.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3"><Link to={`/embarque/${ev.embarque.id}`} className="font-semibold text-sky-800 hover:underline">{ev.embarque.buque}</Link></td>
                  <td className="pr-3"><BadgeSemaforo s={ev.semaforo} /></td>
                  <td className="pr-3 text-right tabular-nums">{fmtUsd(ev.valorTotalUsd)}</td>
                  <td className="pr-3 text-right tabular-nums">{ev.activo && ev.valorEnRiesgoUsd ? fmtUsd(ev.valorEnRiesgoUsd) : '—'}</td>
                  <td className="pr-3 text-xs">{ev.poliza ? <>{ev.poliza.aseguradora}<br /><span className="text-slate-500">{ev.poliza.cobertura} · {ev.poliza.coberturaPct} % · deducible {fmtUsd(ev.poliza.deducibleUsd)}</span></> : '—'}</td>
                  <td className="pr-3">{ev.poliza?.excluyeRetraso ? <span className="font-bold text-red-700">⚠ Sí</span> : <span className="text-emerald-700">No</span>}</td>
                  <td className="text-xs">{ev.poliza ? `${ev.poliza.plazoAvisoHoras} h desde el evento` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>

      <Tarjeta titulo="Avisos a la aseguradora en curso">
        {!contingencias.length ? <Vacio>No hay eventos que requieran aviso.</Vacio> : contingencias.map((ev) => (
          <div key={ev.embarque.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 p-3 ring-1 ring-amber-300">
            <div className="text-sm">
              <strong>{ev.embarque.buque}</strong>: aviso a {ev.poliza!.aseguradora} dentro de {ev.poliza!.plazoAvisoHoras} h desde la falla.
              {ev.poliza!.excluyeRetraso && <div className="font-semibold text-red-800">La póliza excluye las pérdidas por retraso: el reclamo por deterioro probablemente será rechazado; la protección real es decidir a tiempo.</div>}
            </div>
            <CuentaRegresiva limite={sumarHoras(ev.inicioEvento!, ev.poliza!.plazoAvisoHoras)} />
          </div>
        ))}
        <div className="mt-3 text-sm"><Link to="/bitacora" className="font-semibold text-sky-800 hover:underline">Ver la bitácora de evidencia para reclamos →</Link></div>
      </Tarjeta>
    </div>
  );
}
