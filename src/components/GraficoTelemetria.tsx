import { dec } from '../domain/fechas';
// Gráfico de telemetría de un contenedor (Recharts): temperatura con banda de rango y atmósfera/humedad.
import { useEffect, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { LecturaTelemetria, Producto } from '../domain/tipos';
import { api } from '../services/api';
import { useApp } from '../state/AppContext';
import { fmtFecha, fmtFechaCorta } from './formato';

interface Props {
  contenedorId: string;
  producto: Producto;
  desde: Date;
  hasta: Date;
  eventos?: { fecha: Date; etiqueta: string }[];
}

export function GraficoTelemetria({ contenedorId, producto, desde, hasta, eventos = [] }: Props) {
  const { config } = useApp();
  const [ventana, setVentana] = useState<'72h' | 'viaje'>('viaje');
  const [serie, setSerie] = useState<LecturaTelemetria[]>([]);
  const ini = ventana === '72h' ? new Date(Math.max(desde.getTime(), hasta.getTime() - 72 * 3.6e6)) : desde;
  const paso = ventana === '72h' ? 1 : Math.max(1, Math.round((hasta.getTime() - desde.getTime()) / 3.6e6 / 240));
  const clave = `${contenedorId}|${ini.getTime()}|${Math.floor(hasta.getTime() / 3.6e6)}|${paso}`;

  useEffect(() => {
    let vigente = true;
    api.serieTelemetria(contenedorId, ini, hasta, paso).then((s) => vigente && setSerie(s));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  const rango = config.rangoTemperatura[producto];
  const datos = serie.map((l) => ({ ...l, t: new Date(l.fecha).getTime() }));
  const dominio: [number, number] = [ini.getTime(), hasta.getTime()];
  const tick = (t: number) => fmtFechaCorta(new Date(t));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="text-sm text-slate-600">
          Contenedor <strong className="font-mono">{contenedorId}</strong> · {serie.length} lecturas
        </div>
        <div className="flex gap-1 text-xs">
          {(['72h', 'viaje'] as const).map((v) => (
            <button key={v} onClick={() => setVentana(v)} className={`rounded px-2 py-1 font-semibold ${ventana === v ? 'bg-sky-800 text-white' : 'bg-slate-100 text-slate-700'}`}>
              {v === '72h' ? 'Últimas 72 h' : 'Todo el viaje'}
            </button>
          ))}
        </div>
      </div>
      <div className="text-xs font-semibold text-slate-500">Temperatura (°C) · banda verde = rango permitido ({rango.min} a {rango.max} °C)</div>
      <div className="h-52">
        <ResponsiveContainer>
          <LineChart data={datos} margin={{ top: 8, right: 16, bottom: 0, left: -10 }}>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="t" type="number" domain={dominio} tickFormatter={tick} tick={{ fontSize: 11, fill: '#64748b' }} stroke="#cbd5e1" />
            <YAxis domain={[(min: number) => Math.min(-1, Math.floor(min)), (max: number) => Math.max(2, Math.ceil(max))]} tick={{ fontSize: 11, fill: '#64748b' }} stroke="#cbd5e1" />
            <ReferenceArea y1={rango.min} y2={rango.max} fill="#10b981" fillOpacity={0.12} />
            {eventos.map((e) => (
              <ReferenceLine key={e.etiqueta} x={e.fecha.getTime()} stroke="#dc2626" strokeDasharray="4 3" label={{ value: e.etiqueta, fontSize: 10, fill: '#991b1b', position: 'insideTopLeft' }} />
            ))}
            <Tooltip labelFormatter={(t) => `${fmtFecha(new Date(Number(t)))} UTC`} formatter={(v: number) => [`${dec(v, 2)} °C`, 'Temperatura']} />
            <Line type="monotone" dataKey="temperaturaC" stroke="#0369a1" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 text-xs font-semibold text-slate-500">Humedad, O₂ y CO₂ (%)</div>
      <div className="h-40">
        <ResponsiveContainer>
          <LineChart data={datos} margin={{ top: 8, right: 16, bottom: 0, left: -10 }}>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="t" type="number" domain={dominio} tickFormatter={tick} tick={{ fontSize: 11, fill: '#64748b' }} stroke="#cbd5e1" />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} stroke="#cbd5e1" />
            <Tooltip labelFormatter={(t) => `${fmtFecha(new Date(Number(t)))} UTC`} formatter={(v: number, n: string) => [`${dec(v, 1)} %`, n]} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line name="Humedad" type="monotone" dataKey="humedadPct" stroke="#0f766e" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line name="O₂" type="monotone" dataKey="o2Pct" stroke="#7c3aed" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line name="CO₂" type="monotone" dataKey="co2Pct" stroke="#c2410c" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
