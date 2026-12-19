// Genera de forma determinista los contenedores y perfiles de telemetría simulados.
// Uso: node scripts/generar-datos.mjs  (sobrescribe src/data/contenedores.json y perfiles-telemetria.json)
import { writeFileSync } from 'node:fs';

// Generador pseudoaleatorio con semilla (mulberry32) para que los datos sean reproducibles.
function prng(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const azar = prng(2024);
const entre = (a, b) => a + (b - a) * azar();
const entero = (a, b) => Math.floor(entre(a, b + 1));

// Dígito verificador ISO 6346 para que los IDs de contenedor sean válidos.
function digitoIso(prefijo, numero) {
  const valores = {};
  let v = 10;
  for (const letra of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (v % 11 === 0) v++;
    valores[letra] = v++;
  }
  const s = prefijo + numero;
  let suma = 0;
  for (let i = 0; i < 10; i++) {
    const c = s[i];
    const val = /[A-Z]/.test(c) ? valores[c] : Number(c);
    suma += val * 2 ** i;
  }
  return (suma % 11) % 10;
}
function idContenedor(prefijo) {
  const n = String(entero(100000, 999999)).padStart(6, '0');
  return `${prefijo}${n}${digitoIso(prefijo, n)}`;
}

const lotes = [
  {
    embarqueId: 'EMB-SAL-01', prefijo: 'MNBU', n: 40, producto: 'cereza', cosecha: ['2024-12-24', '2024-12-26'],
    cajas: [4200, 4450], fobCaja: [19.8, 21.2], destinoCaja: [36, 40],
    importadores: [['Guangzhou Fresh Fruits Co. (ficticio)', 18], ['Shenzhen Red Pearl Trading (ficticio)', 14], ['Hong Kong Cherry House (ficticio)', 8]],
  },
  {
    embarqueId: 'EMB-AND-02', prefijo: 'CRLU', n: 18, producto: 'cereza', cosecha: ['2024-12-14', '2024-12-16'],
    cajas: [4200, 4400], fobCaja: [19.5, 21], destinoCaja: [35, 39],
    importadores: [['Shanghai Golden Orchard Ltd. (ficticio)', 18]],
  },
  {
    embarqueId: 'EMB-CAP-03', prefijo: 'TRIU', n: 22, producto: 'cereza', cosecha: ['2024-12-31', '2025-01-02'],
    cajas: [4250, 4450], fobCaja: [20, 21.5], destinoCaja: [36, 41],
    importadores: [['Hong Kong Cherry House (ficticio)', 12], ['Guangzhou Fresh Fruits Co. (ficticio)', 10]],
  },
  {
    embarqueId: 'EMB-SOU-04', prefijo: 'SZLU', n: 15, producto: 'cereza', cosecha: ['2024-12-19', '2024-12-20'],
    cajas: [4200, 4400], fobCaja: [19.5, 21], destinoCaja: [35, 39],
    importadores: [['Shenzhen Red Pearl Trading (ficticio)', 15]],
  },
  {
    embarqueId: 'EMB-OCE-05', prefijo: 'CRLU', n: 14, producto: 'cereza', cosecha: ['2025-01-06', '2025-01-08'],
    cajas: [4200, 4450], fobCaja: [20, 21.5], destinoCaja: [37, 41],
    importadores: [['Busan Premium Fruit (ficticio)', 14]],
  },
  {
    embarqueId: 'EMB-BLU-06', prefijo: 'TRIU', n: 12, producto: 'arandano', cosecha: ['2024-12-29', '2024-12-31'],
    cajas: [4800, 5200], fobCaja: [10, 11], destinoCaja: [17, 20],
    importadores: [['Rotterdam Berry Partners (ficticio)', 12]],
  },
];

const contenedores = [];
const perfiles = [];
for (const lote of lotes) {
  const lista = lote.importadores.flatMap(([nombre, k]) => Array(k).fill(nombre));
  const [c0, c1] = lote.cosecha.map((d) => new Date(d + 'T12:00:00Z').getTime());
  for (let i = 0; i < lote.n; i++) {
    const cajas = entero(...lote.cajas);
    const fob = entre(...lote.fobCaja);
    const cosecha = new Date(c0 + Math.round(entre(0, 1) * (c1 - c0) / 3.6e6) * 3.6e6);
    const id = idContenedor(lote.prefijo);
    contenedores.push({
      id,
      embarqueId: lote.embarqueId,
      producto: lote.producto,
      cajas,
      fechaCosecha: cosecha.toISOString(),
      // Algunos packings informan la vida útil por variedad; el resto usa el SUPUESTO por producto.
      vidaUtilDias: azar() < 0.15 ? (azar() < 0.5 ? 38 : 42) : null,
      valorFobUsd: Math.round(cajas * fob),
      importador: lista[i],
      precioDestinoUsdCaja: Math.round(entre(...lote.destinoCaja) * 100) / 100,
    });
    perfiles.push({
      contenedorId: id,
      setpointC: lote.producto === 'cereza' ? 0 : 0.5,
      cortesSenal: [],
      excursiones: [],
      sinEnergia: [],
    });
  }
}

// Casos de calidad de datos en el Southern Reefer (para demostrar la validación).
const sou = contenedores.filter((c) => c.embarqueId === 'EMB-SOU-04');
sou[2].fechaCosecha = null; // campo faltante
sou[2].vidaUtilDias = null;
perfiles.find((p) => p.contenedorId === sou[4].id).cortesSenal.push({ desde: '2025-01-14T02:00:00Z', hasta: '2025-01-15T06:00:00Z' });
perfiles.find((p) => p.contenedorId === sou[7].id).excursiones.push({ desde: '2025-01-13T20:00:00Z', hasta: '2025-01-15T08:00:00Z', deltaC: 2.2 });
// Corte de energía breve en un contenedor del Blue Antarctic.
const blu = contenedores.filter((c) => c.embarqueId === 'EMB-BLU-06');
perfiles.find((p) => p.contenedorId === blu[3].id).sinEnergia.push({ desde: '2025-01-14T09:00:00Z', hasta: '2025-01-14T14:00:00Z' });
// Corte breve de señal en el Saltoro durante la deriva (menor al umbral: no genera alerta).
const sal = contenedores.filter((c) => c.embarqueId === 'EMB-SAL-01');
perfiles.find((p) => p.contenedorId === sal[5].id).cortesSenal.push({ desde: '2025-01-19T03:00:00Z', hasta: '2025-01-19T07:00:00Z' });

writeFileSync(new URL('../src/data/contenedores.json', import.meta.url), JSON.stringify(contenedores, null, 2) + '\n');
writeFileSync(new URL('../src/data/perfiles-telemetria.json', import.meta.url), JSON.stringify(perfiles, null, 2) + '\n');

const total = contenedores.reduce((s, c) => s + c.valorFobUsd, 0);
const saltoro = sal.reduce((s, c) => s + c.valorFobUsd, 0);
console.log(`Contenedores: ${contenedores.length} · Valor temporada: US$ ${total.toLocaleString('es-CL')} · Saltoro: ${((saltoro / total) * 100).toFixed(1)} %`);
