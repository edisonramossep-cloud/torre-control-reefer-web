import { dec } from '../domain/fechas';
// Panel general: KPIs, mapa de la flota, alertas priorizadas y resumen de embarques.
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import { tiempoMedioDeteccion } from '../domain/motor';
import { gestionVigente } from '../domain/evidencia';
import { Kpi, Tarjeta } from '../components/ui';
import { MapaFlota } from '../components/MapaFlota';
import { ListaAlertas } from '../components/ListaAlertas';
import { TablaEmbarques } from '../components/TablaEmbarques';
import { CuentaRegresiva } from '../components/CuentaRegresiva';
import { BadgeSemaforo } from '../components/Semaforo';
import { fmtUsdCorto } from '../components/formato';

export default function PanelGeneral() {
  const { flota, config, gestion, ahora } = useApp();
  const navegar = useNavigate();
  if (!flota) return null;
  const activos = flota.embarques.filter((e) => e.activo);
  const enRiesgo = activos.flatMap((e) => e.contenedores).filter((c) => c.semaforo !== 'verde').length;
  const totalCont = activos.reduce((s, e) => s + e.contenedores.length, 0);
  const abiertas = flota.alertas.filter((a) => a.vigente && gestionVigente(gestion[a.id], ahora)?.estado !== 'cerrada');
  const criticas = abiertas.filter((a) => a.severidad === 'critica').length;
  const tmd = tiempoMedioDeteccion(flota.alertas);
  const decisiones = flota.embarques.filter((e) => e.requiereDecision);

  return (
    <div className="space-y-4">
      {decisiones.map((ev) => (
        <div key={ev.embarque.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-red-50 p-4 ring-2 ring-red-500">
          <div>
            <div className="flex items-center gap-2 text-lg font-bold text-red-900">
              🚨 {ev.embarque.buque} requiere una decisión <BadgeSemaforo s={ev.semaforo} />
            </div>
            <div className="text-sm text-red-900">
              {ev.nav.estado === 'detenido' ? 'Buque detenido. ' : ''}
              {fmtUsdCorto(ev.valorTotalUsd)} en juego · {ev.contenedores.length} contenedores.
              {ev.proximoPnr ? ` Próximo punto de no retorno: "${ev.proximoPnr.titulo}".` : ' Ya no quedan alternativas vigentes.'}
            </div>
          </div>
          <div className="flex items-center gap-4">
            {ev.proximoPnr && <CuentaRegresiva limite={ev.proximoPnr.puntoNoRetorno} grande />}
            <Link to={`/decision/${ev.embarque.id}`} className="rounded-lg bg-red-600 px-4 py-2 font-bold text-white hover:bg-red-700">Abrir módulo de decisión →</Link>
          </div>
        </div>
      ))}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi etiqueta="Embarques activos" valor={activos.length} detalle={`${totalCont} contenedores en tránsito`} />
        <Kpi etiqueta="Contenedores en riesgo" valor={enRiesgo} detalle={`${totalCont ? Math.round((enRiesgo / totalCont) * 100) : 0} % de los en tránsito`} tono={enRiesgo ? 'alerta' : 'normal'} />
        <Kpi etiqueta="USD expuestos" valor={fmtUsdCorto(flota.exposicion.totalUsd)} detalle={`de ${fmtUsdCorto(flota.valorTemporadaUsd)} de la temporada`} tono={flota.exposicion.totalUsd ? 'critico' : 'normal'} />
        <Kpi etiqueta="Alertas abiertas" valor={abiertas.length} detalle={`${criticas} críticas`} tono={criticas ? 'critico' : abiertas.length ? 'alerta' : 'normal'} />
        <Kpi etiqueta="Tiempo medio de detección" valor={tmd == null ? '—' : `${dec(tmd, 1)} h`} detalle="desde el inicio de la condición" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Tarjeta titulo="Mapa de la flota" className="xl:col-span-2">
          <MapaFlota embarques={flota.embarques} onSeleccionar={(id) => navegar(`/embarque/${id}`)} />
        </Tarjeta>
        <Tarjeta titulo="Alertas priorizadas" accion={<Link to="/alertas" className="text-sm font-semibold text-sky-800 hover:underline">Centro de alertas →</Link>}>
          <div className="max-h-[420px] overflow-y-auto pr-1">
            <ListaAlertas alertas={flota.alertas} />
          </div>
        </Tarjeta>
      </div>

      <Tarjeta titulo="Embarques de la temporada">
        <TablaEmbarques embarques={flota.embarques} umbralDiscrepanciaH={config.discrepanciaEtaHoras} />
      </Tarjeta>
    </div>
  );
}
