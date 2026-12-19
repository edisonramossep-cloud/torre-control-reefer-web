import { describe, expect, it } from 'vitest';
import { avanceProtocolo, estadoTarea, generarProtocolo } from './protocolo';
import { encadenar, verificarCadena, aCsv } from './bitacora';
import type { Poliza } from './tipos';

const pol: Poliza = { id: 'P', aseguradora: 'A', cobertura: 'C', coberturaPct: 100, deducibleUsd: 0, excluyeRetraso: true, plazoAvisoHoras: 36, notas: '' };
const act = new Date('2025-01-13T06:00:00Z');
const evento = new Date('2025-01-13T04:00:00Z');

describe('protocolo de contingencia', () => {
  const tareas = generarProtocolo(act, evento, pol, new Date('2025-01-17T00:00:00Z'));
  it('incluye las 4 fases', () => {
    expect(new Set(tareas.map((t) => t.fase))).toEqual(new Set(['0-24 h', '24-48 h', 'Día 2-7', 'Continuo']));
  });
  it('el aviso a la aseguradora respeta el plazo de la póliza si es menor a 48 h', () => {
    const t = tareas.find((x) => x.id === 'aviso-aseguradora')!;
    expect(t.plazo?.toISOString()).toBe('2025-01-14T16:00:00.000Z'); // evento + 36 h
    expect(t.nota).toMatch(/excluye/);
  });
  it('el plan B vence en el punto de no retorno', () => {
    expect(tareas.find((x) => x.id === 'plan-b')!.plazo?.toISOString()).toBe('2025-01-17T00:00:00.000Z');
  });
  it('estados: pendiente, por vencer, vencida y completada', () => {
    const t = tareas[0]; // plazo: act + 24 h
    expect(estadoTarea(t, undefined, new Date('2025-01-13T10:00:00Z'))).toBe('pendiente');
    expect(estadoTarea(t, undefined, new Date('2025-01-14T02:00:00Z'))).toBe('por_vencer');
    expect(estadoTarea(t, undefined, new Date('2025-01-14T07:00:00Z'))).toBe('vencida');
    expect(estadoTarea(t, new Date('2025-01-13T08:00:00Z'), new Date('2025-01-14T07:00:00Z'))).toBe('completada');
    // Una tarea completada "en el futuro" del reloj (modo demo rebobinado) no cuenta.
    expect(estadoTarea(t, new Date('2025-01-13T08:00:00Z'), new Date('2025-01-13T07:00:00Z'))).toBe('pendiente');
  });
  it('calcula el avance', () => {
    expect(avanceProtocolo(['completada', 'pendiente', 'vencida', 'completada'])).toBe(50);
    expect(avanceProtocolo([])).toBe(0);
  });
});

describe('bitácora de evidencia', () => {
  const entradas = [
    { id: '2', fecha: '2025-01-13T06:00:00Z', tipo: 'alerta' as const, descripcion: 'Buque detenido', autor: 'Sistema' },
    { id: '1', fecha: '2025-01-13T05:00:00Z', tipo: 'alerta' as const, descripcion: 'Discrepancia "ETA"', autor: 'Sistema' },
  ];
  it('ordena por fecha y encadena hashes verificables', () => {
    const c = encadenar(entradas);
    expect(c.map((e) => e.id)).toEqual(['1', '2']);
    expect(verificarCadena(c)).toBe(true);
  });
  it('detecta una alteración de la evidencia', () => {
    const c = encadenar(entradas);
    c[0] = { ...c[0], descripcion: 'Alterado' };
    expect(verificarCadena(c)).toBe(false);
  });
  it('exporta CSV con encabezados en español y comillas escapadas', () => {
    const csv = aCsv(encadenar(entradas));
    expect(csv.startsWith('\uFEFF"Fecha (UTC)";"Tipo"')).toBe(true);
    expect(csv).toContain('"Discrepancia ""ETA"""');
  });
});
