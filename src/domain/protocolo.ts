// Protocolo de contingencia: checklist con plazos que se activa automáticamente (funciones puras).
import type { Poliza, Rol } from './tipos';
import { horasEntre, minFecha, sumarHoras } from './fechas';

export type FaseProtocolo = '0-24 h' | '24-48 h' | 'Día 2-7' | 'Continuo';
export type EstadoTarea = 'completada' | 'vencida' | 'por_vencer' | 'pendiente';

export interface TareaProtocolo {
  id: string;
  fase: FaseProtocolo;
  texto: string;
  rol: Rol;
  plazo: Date | null;
  nota?: string;
}

/**
 * Genera las tareas del protocolo a partir de la activación (detección del evento).
 * @param inicioEvento momento en que ocurrió la falla (base del plazo de la póliza)
 * @param pnr punto de no retorno más próximo de las alternativas (plan B)
 */
export function generarProtocolo(activacion: Date, inicioEvento: Date, poliza?: Poliza, pnr?: Date | null): TareaProtocolo[] {
  const h = (n: number) => sumarHoras(activacion, n);
  const plazoSeguro = poliza ? minFecha(h(48), sumarHoras(inicioEvento, poliza.plazoAvisoHoras)) : h(48);
  return [
    { id: 'confirmar-falla', fase: '0-24 h', rol: 'analista', plazo: h(24), texto: 'Confirmar la falla con la naviera y contrastar con datos AIS (posición y velocidad).' },
    { id: 'verificar-energia', fase: '0-24 h', rol: 'analista', plazo: h(24), texto: 'Verificar energía y funcionamiento de los reefers (telemetría de cada contenedor).' },
    { id: 'cuantificar-usd', fase: '0-24 h', rol: 'finanzas', plazo: h(24), texto: 'Cuantificar los USD expuestos por embarque e importador.' },
    {
      id: 'aviso-aseguradora',
      fase: '24-48 h',
      rol: 'finanzas',
      plazo: plazoSeguro,
      texto: `Avisar a la aseguradora por escrito${poliza ? ` (${poliza.aseguradora}, plazo de póliza ${poliza.plazoAvisoHoras} h)` : ''}.`,
      nota: poliza?.excluyeRetraso ? 'La póliza excluye pérdidas por retraso: avisar igual para preservar derechos.' : undefined,
    },
    { id: 'aviso-importador', fase: '24-48 h', rol: 'comercial', plazo: h(48), texto: 'Avisar al importador y abrir la conversación de renegociación.' },
    { id: 'plazo-reparacion', fase: '24-48 h', rol: 'analista', plazo: h(48), texto: 'Pedir a la naviera el plazo de reparación POR ESCRITO.' },
    { id: 'evaluar-opciones', fase: 'Día 2-7', rol: 'comercial', plazo: h(72), texto: 'Evaluar las opciones en el módulo de decisión y fijar el punto de no retorno.' },
    {
      id: 'plan-b',
      fase: 'Día 2-7',
      rol: 'comercial',
      plazo: pnr ?? h(7 * 24),
      texto: 'Ejecutar el plan B si se alcanza el punto de no retorno sin reparación confirmada.',
    },
    { id: 'evidencia', fase: 'Continuo', rol: 'analista', plazo: null, texto: 'Guardar evidencia: telemetría, comunicaciones, cartas de la naviera y decisiones (bitácora).' },
  ];
}

/** Estado de una tarea en el instante `ahora`. "Por vencer" = quedan menos de 6 h. */
export function estadoTarea(tarea: TareaProtocolo, completadaEn: Date | undefined, ahora: Date): EstadoTarea {
  if (completadaEn && completadaEn <= ahora) return 'completada';
  if (!tarea.plazo) return 'pendiente';
  const restantes = horasEntre(ahora, tarea.plazo);
  if (restantes < 0) return 'vencida';
  if (restantes < 6) return 'por_vencer';
  return 'pendiente';
}

/** Porcentaje de tareas completadas. */
export function avanceProtocolo(estados: EstadoTarea[]): number {
  if (!estados.length) return 0;
  return Math.round((estados.filter((e) => e === 'completada').length / estados.length) * 100);
}
