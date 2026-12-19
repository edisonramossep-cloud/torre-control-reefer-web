// Configuración: umbrales del semáforo, vida útil por producto, rangos de temperatura y supuestos de decisión.
import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { CONFIG_POR_DEFECTO } from '../domain/configuracion';
import type { Configuracion as Cfg, ParametrosDecision, Producto } from '../domain/tipos';
import { Boton, Supuesto, Tarjeta } from '../components/ui';
import { api } from '../services/api';

function Campo({ etiqueta, valor, onChange, paso = 1, sufijo, supuesto }: { etiqueta: string; valor: number; onChange: (n: number) => void; paso?: number; sufijo?: string; supuesto?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span>{etiqueta}{supuesto && <Supuesto />}</span>
      <span className="flex items-center gap-1">
        <input type="number" step={paso} value={valor} onChange={(e) => onChange(Number(e.target.value))}
          className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-right tabular-nums" />
        {sufijo && <span className="w-14 text-xs text-slate-500">{sufijo}</span>}
      </span>
    </label>
  );
}

export default function Configuracion() {
  const { config, setConfig, reiniciarEstado } = useApp();
  const [b, setB] = useState<Cfg>(config);
  const [msg, setMsg] = useState('');
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const set = (p: Partial<Cfg>) => { setB({ ...b, ...p }); setMsg(''); };
  const setD = (p: Partial<ParametrosDecision>) => set({ decision: { ...b.decision, ...p } });
  const errores: string[] = [];
  if (b.umbralVerdeDias <= b.umbralAmarilloDias) errores.push('El umbral VERDE debe ser mayor que el AMARILLO.');
  (['cereza', 'arandano'] as Producto[]).forEach((p) => {
    if (b.rangoTemperatura[p].min >= b.rangoTemperatura[p].max) errores.push(`Rango de temperatura inválido para ${p}.`);
    if (b.vidaUtilDias[p] <= 0) errores.push(`La vida útil de ${p} debe ser positiva.`);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Configuración</h1>
          <p className="text-slate-600">Los cambios se aplican a todo el motor de riesgo y se guardan en este navegador. Fuente de datos: <strong>{api.nombre}</strong>.</p>
        </div>
        <div className="flex gap-2">
          <Boton variante="secundario" onClick={() => { setB(CONFIG_POR_DEFECTO); setMsg(''); }}>Valores por defecto</Boton>
          <Boton disabled={errores.length > 0} onClick={() => { setConfig(b); setMsg('✔ Configuración guardada'); }}>Guardar</Boton>
        </div>
      </div>
      {errores.length > 0 && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{errores.map((e) => <div key={e}>⚠ {e}</div>)}</div>}
      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{msg}</div>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Tarjeta titulo="Semáforo (margen en días)">
          <Campo etiqueta="VERDE si el margen es mayor a" valor={b.umbralVerdeDias} onChange={(n) => set({ umbralVerdeDias: n })} sufijo="días" />
          <Campo etiqueta="ROJO si el margen es menor a" valor={b.umbralAmarilloDias} onChange={(n) => set({ umbralAmarilloDias: n })} sufijo="días" />
          <p className="mt-2 text-xs text-slate-500">AMARILLO entre ambos umbrales. NEGRO si la ETA supera el fin de la vida útil.</p>
        </Tarjeta>
        <Tarjeta titulo="Vida útil por producto">
          <Campo etiqueta="Cereza" valor={b.vidaUtilDias.cereza} onChange={(n) => set({ vidaUtilDias: { ...b.vidaUtilDias, cereza: n } })} sufijo="días" supuesto />
          <Campo etiqueta="Arándano" valor={b.vidaUtilDias.arandano} onChange={(n) => set({ vidaUtilDias: { ...b.vidaUtilDias, arandano: n } })} sufijo="días" supuesto />
          <Campo etiqueta="Días mínimos para vender al llegar" valor={b.diasMinimosComercializacion} onChange={(n) => set({ diasMinimosComercializacion: n })} sufijo="días" supuesto />
          <p className="mt-2 text-xs text-slate-500">Se usa cuando el packing no informa la vida útil del lote.</p>
        </Tarjeta>
        <Tarjeta titulo="Rangos de temperatura">
          {(['cereza', 'arandano'] as Producto[]).map((p) => (
            <div key={p}>
              <div className="mt-1 text-xs font-bold uppercase text-slate-500">{p === 'cereza' ? 'Cereza' : 'Arándano'}</div>
              <Campo etiqueta="Mínimo" paso={0.1} valor={b.rangoTemperatura[p].min} onChange={(n) => set({ rangoTemperatura: { ...b.rangoTemperatura, [p]: { ...b.rangoTemperatura[p], min: n } } })} sufijo="°C" />
              <Campo etiqueta="Máximo" paso={0.1} valor={b.rangoTemperatura[p].max} onChange={(n) => set({ rangoTemperatura: { ...b.rangoTemperatura, [p]: { ...b.rangoTemperatura[p], max: n } } })} sufijo="°C" />
            </div>
          ))}
        </Tarjeta>
        <Tarjeta titulo="Validación de datos">
          <Campo etiqueta="Discrepancia de ETA tolerada" valor={b.discrepanciaEtaHoras} onChange={(n) => set({ discrepanciaEtaHoras: n })} sufijo="horas" />
          <Campo etiqueta="Alerta sin señal después de" valor={b.sinSenalHoras} onChange={(n) => set({ sinSenalHoras: n })} sufijo="horas" />
          <Campo etiqueta="Concentración máxima por buque" valor={b.concentracionMaxPct} onChange={(n) => set({ concentracionMaxPct: n })} sufijo="%" />
          <Campo etiqueta="Reparación supuesta al detenerse" valor={b.diasReparacionSupuestos} onChange={(n) => set({ diasReparacionSupuestos: n })} sufijo="días" supuesto />
        </Tarjeta>
        <Tarjeta titulo="Supuestos del módulo de decisión" className="lg:col-span-2">
          <div className="grid gap-x-8 md:grid-cols-2">
            <Campo etiqueta="Prob. de reparación a tiempo" valor={b.decision.probReparacionATiempoPct} onChange={(n) => setD({ probReparacionATiempoPct: n })} sufijo="%" supuesto />
            <Campo etiqueta="Movilización para transbordo" valor={b.decision.diasMovilizacionTransbordo} onChange={(n) => setD({ diasMovilizacionTransbordo: n })} sufijo="días" supuesto />
            <Campo etiqueta="Operación de transbordo" valor={b.decision.diasOperacionTransbordo} onChange={(n) => setD({ diasOperacionTransbordo: n })} sufijo="días" supuesto />
            <Campo etiqueta="Costo fijo de transbordo" paso={10000} valor={b.decision.costoTransbordoBaseUsd} onChange={(n) => setD({ costoTransbordoBaseUsd: n })} sufijo="USD" supuesto />
            <Campo etiqueta="Costo de transbordo por contenedor" paso={500} valor={b.decision.costoTransbordoPorContenedorUsd} onChange={(n) => setD({ costoTransbordoPorContenedorUsd: n })} sufijo="USD" supuesto />
            <Campo etiqueta="Merma por transbordo" valor={b.decision.mermaTransbordoPct} onChange={(n) => setD({ mermaTransbordoPct: n })} sufijo="%" supuesto />
            <Campo etiqueta="Descuento de venta anticipada" valor={b.decision.descuentoVentaAnticipadaPct} onChange={(n) => setD({ descuentoVentaAnticipadaPct: n })} sufijo="%" supuesto />
            <Campo etiqueta="Vida útil mínima exigida por el comprador" valor={b.decision.diasVidaMinimaComprador} onChange={(n) => setD({ diasVidaMinimaComprador: n })} sufijo="días" supuesto />
            <Campo etiqueta="Gastos de la venta anticipada" valor={b.decision.gastosVentaAnticipadaPct} onChange={(n) => setD({ gastosVentaAnticipadaPct: n })} sufijo="%" supuesto />
          </div>
        </Tarjeta>
      </div>

      <Tarjeta titulo="Datos guardados en este navegador">
        <p className="mb-2 text-sm text-slate-600">Borra decisiones, estados de alertas, tareas del protocolo, comunicaciones y configuración guardadas (localStorage).</p>
        {confirmarBorrado ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-red-800">¿Seguro? Esto no se puede deshacer.</span>
            <Boton variante="peligro" onClick={() => { reiniciarEstado(); setB(CONFIG_POR_DEFECTO); setMsg('✔ Datos borrados'); setConfirmarBorrado(false); }}>Sí, borrar</Boton>
            <Boton variante="secundario" onClick={() => setConfirmarBorrado(false)}>Cancelar</Boton>
          </div>
        ) : (
          <Boton variante="peligro" onClick={() => setConfirmarBorrado(true)}>Borrar datos guardados</Boton>
        )}
      </Tarjeta>
    </div>
  );
}
