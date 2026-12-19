import { describe, expect, it } from 'vitest';
import { clasificarSemaforo, finVidaUtil, margenRiesgo, peorSemaforo, vidaUtilEfectiva, vidaUtilRestante } from './vidaUtil';
import { CONFIG_POR_DEFECTO as cfg } from './configuracion';
import type { Contenedor } from './tipos';

const cont = (extra: Partial<Contenedor> = {}): Contenedor => ({
  id: 'MNBU1234565', embarqueId: 'E1', producto: 'cereza', cajas: 4000,
  fechaCosecha: '2024-12-25T00:00:00Z', vidaUtilDias: null, valorFobUsd: 80000,
  importador: 'Imp', precioDestinoUsdCaja: 38, ...extra,
});

describe('vida útil', () => {
  it('usa el SUPUESTO de 40 días para cereza cuando no viene informada', () => {
    expect(vidaUtilEfectiva(cont(), cfg)).toEqual({ dias: 40, esSupuesto: true });
  });
  it('respeta la vida útil informada por el packing', () => {
    expect(vidaUtilEfectiva(cont({ vidaUtilDias: 35 }), cfg)).toEqual({ dias: 35, esSupuesto: false });
  });
  it('vida útil restante = vida útil − días desde la cosecha', () => {
    expect(vidaUtilRestante(cont(), new Date('2025-01-14T00:00:00Z'), cfg)).toBeCloseTo(20);
  });
  it('fin de vida útil = cosecha + vida útil', () => {
    expect(finVidaUtil(cont(), cfg)?.toISOString()).toBe('2025-02-03T00:00:00.000Z');
  });
  it('devuelve null si falta la fecha de cosecha', () => {
    expect(finVidaUtil(cont({ fechaCosecha: null }), cfg)).toBeNull();
    expect(vidaUtilRestante(cont({ fechaCosecha: null }), new Date(), cfg)).toBeNull();
  });
});

describe('margen de riesgo y semáforo', () => {
  it('margen = fin de vida útil − ETA en días', () => {
    expect(margenRiesgo(new Date('2025-02-01T00:00:00Z'), new Date('2025-01-27T12:00:00Z'))).toBeCloseTo(4.5);
  });
  it.each([
    [10, 'verde'],
    [7.01, 'verde'],
    [7, 'amarillo'],
    [5, 'amarillo'],
    [3, 'amarillo'],
    [2.99, 'rojo'],
    [0, 'rojo'],
    [-0.1, 'negro'],
  ])('margen %s días → %s', (m, esperado) => {
    expect(clasificarSemaforo(m, cfg)).toBe(esperado);
  });
  it('los umbrales son configurables', () => {
    expect(clasificarSemaforo(8, { umbralVerdeDias: 10, umbralAmarilloDias: 5 })).toBe('amarillo');
    expect(clasificarSemaforo(4, { umbralVerdeDias: 10, umbralAmarilloDias: 5 })).toBe('rojo');
  });
  it('el semáforo del embarque es el peor de sus contenedores', () => {
    expect(peorSemaforo(['verde', 'amarillo', 'verde'])).toBe('amarillo');
    expect(peorSemaforo(['rojo', 'negro'])).toBe('negro');
    expect(peorSemaforo([])).toBe('verde');
  });
});
