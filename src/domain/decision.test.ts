import { describe, expect, it } from 'vitest';
import { evaluarOpciones, mejorOpcion, opcionEsperar, opcionSeguro, opcionTransbordo, opcionVentaAnticipada, opcionesRedestino, proximoPuntoNoRetorno, puntoNoRetorno, type ContextoDecision } from './decision';
import { CONFIG_POR_DEFECTO as cfg } from './configuracion';
import type { MercadoAlternativo, Poliza } from './tipos';

const poliza: Poliza = {
  id: 'P', aseguradora: 'A', cobertura: 'ICC A', coberturaPct: 100, deducibleUsd: 25000, excluyeRetraso: true, plazoAvisoHoras: 72, notas: '',
};
const mercado: MercadoAlternativo = {
  id: 'M', puerto: 'Kaohsiung', pais: 'Taiwán', region: 'asia', coordenada: [0, 0], diasTransitoDelta: -1, precioRelativoPct: 85, costoDesvioUsdPorContenedor: 1500, notas: '',
};
const ctx = (extra: Partial<ContextoDecision> = {}): ContextoDecision => ({
  ahora: new Date('2025-01-14T00:00:00Z'),
  valorTotalUsd: 1_000_000,
  nContenedores: 10,
  finVidaUtil: new Date('2025-02-01T00:00:00Z'),
  diasNavegacionRestante: 7,
  detenido: true,
  inicioEvento: new Date('2025-01-13T00:00:00Z'),
  diasMinimosComercializacion: 3,
  poliza,
  mercados: [mercado],
  params: cfg.decision,
  ...extra,
});

describe('punto de no retorno', () => {
  it('PNR = fin de vida útil − (días de ejecución + días mínimos de venta)', () => {
    expect(puntoNoRetorno(new Date('2025-02-01T00:00:00Z'), 7, 3).toISOString()).toBe('2025-01-22T00:00:00.000Z');
  });
  it('esperar: última fecha en que el buque debe reanudar', () => {
    const o = opcionEsperar(ctx());
    expect(o.puntoNoRetorno?.toISOString()).toBe('2025-01-22T00:00:00.000Z');
    expect(o.vigente).toBe(true);
    expect(o.usdRecuperables).toBe(500_000); // 50 % de probabilidad (SUPUESTO)
    expect(o.peorCasoUsd).toBe(1_000_000);
  });
  it('transbordo: suma movilización (3) + operación (2) + navegación (7) + 3 días de venta', () => {
    const o = opcionTransbordo(ctx());
    expect(o.puntoNoRetorno?.toISOString()).toBe('2025-01-17T00:00:00.000Z');
    expect(o.costoUsd).toBe(150_000 + 4_500 * 10);
    expect(o.usdRecuperables).toBe(900_000);
    expect(o.netoUsd).toBe(900_000 - 195_000);
  });
  it('una opción vencida no recupera USD', () => {
    const o = opcionTransbordo(ctx({ ahora: new Date('2025-01-18T00:00:00Z') }));
    expect(o.vigente).toBe(false);
    expect(o.usdRecuperables).toBe(0);
    expect(o.netoUsd).toBe(0);
  });
  it('redestinar a un puerto más cercano extiende el PNR un día respecto del transbordo', () => {
    const [o] = opcionesRedestino(ctx());
    expect(o.puntoNoRetorno?.toISOString()).toBe('2025-01-18T00:00:00.000Z');
    expect(o.usdRecuperables).toBeCloseTo(1_000_000 * 0.85 * 0.9);
  });
  it('venta anticipada: el comprador exige 10 días de vida útil al cerrar', () => {
    const o = opcionVentaAnticipada(ctx());
    expect(o.puntoNoRetorno?.toISOString()).toBe('2025-01-22T00:00:00.000Z');
    expect(o.usdRecuperables).toBe(550_000);
  });
});

describe('seguro', () => {
  it('advierte y no recupera USD si la póliza excluye el retraso', () => {
    const o = opcionSeguro(ctx());
    expect(o.usdRecuperables).toBe(0);
    expect(o.advertencia).toMatch(/EXCLUYE/);
    expect(o.puntoNoRetorno?.toISOString()).toBe('2025-01-16T00:00:00.000Z'); // 72 h desde el evento
  });
  it('con endoso de demora recupera cobertura − deducible', () => {
    const o = opcionSeguro(ctx({ poliza: { ...poliza, excluyeRetraso: false, coberturaPct: 90, deducibleUsd: 40_000 } }));
    expect(o.usdRecuperables).toBe(860_000);
    expect(o.advertencia).toBeUndefined();
  });
});

describe('comparador', () => {
  it('ordena las opciones operativas vigentes por USD netos y deja el seguro al final', () => {
    const ops = evaluarOpciones(ctx());
    expect(ops[ops.length - 1].id).toBe('seguro');
    const operativas = ops.slice(0, -1);
    for (let i = 1; i < operativas.length; i++) expect(operativas[i - 1].netoUsd).toBeGreaterThanOrEqual(operativas[i].netoUsd);
    expect(mejorOpcion(ops)?.id).toBe('transbordo');
  });
  it('el próximo PNR es el más cercano entre las vigentes', () => {
    expect(proximoPuntoNoRetorno(evaluarOpciones(ctx()))?.id).toBe('seguro');
    const soloOperativas = evaluarOpciones(ctx()).filter((o) => !o.complementaria);
    expect(proximoPuntoNoRetorno(soloOperativas)?.id).toBe('transbordo');
  });
  it('sin opciones vigentes no hay mejor opción (pérdida total)', () => {
    expect(mejorOpcion(evaluarOpciones(ctx({ ahora: new Date('2025-01-30T00:00:00Z') })))).toBeNull();
  });
});
