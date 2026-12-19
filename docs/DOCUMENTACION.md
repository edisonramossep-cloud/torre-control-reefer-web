# 🍒 Torre de Control Reefer — Documentación completa

> ⚠ **Datos simulados con fines académicos, basados en antecedentes públicos del caso.** No es un producto comercial ni constituye asesoría.

🌐 **Ver en línea:** https://edisonramossep-cloud.github.io/torre-control-reefer-web/

Prototipo web de una "torre de control" para una exportadora de fruta perecible (cereza y arándano) que permite **monitorear** embarques y contenedores, **anticipar** riesgos comparando la vida útil restante con la ETA real y **apoyar la decisión** ante contingencias con opciones cuantificadas en USD.

---

## 1. El problema

En la temporada 2024-2025 el **Maersk Saltoro** zarpó de San Antonio el 27-dic-2024 con 1.353 contenedores refrigerados de cereza hacia Nansha (China), valorizados en ~US$ 120 millones. El 13-ene-2025 (día 17) sufrió una **falla del motor principal** y quedó a la deriva. Reanudó el 4-feb y llegó el 17-feb: **52 días** después del zarpe, cuando un viaje express dura 23-25. La aduana china rechazó la carga.

Los reefers siguieron funcionando: **el problema no fue la temperatura, fue el TIEMPO** y la falta de una decisión oportuna.

Caso de referencia: **Kriti Rex (1991)**. Tras la falla del motor se ofreció un buque de reemplazo; se esperó la reparación y la carga de plátanos se perdió por completo. Lección: *sin una fecha límite de decisión, esperar es lo que destruye el valor.*

## 2. La solución

| Necesidad | Lo que hace el MVP |
|---|---|
| Monitorear | Mapa de la flota con semáforo, ETA calculada por posición y velocidad, telemetría por contenedor y validación de datos (discrepancia de ETA > 24 h, sin señal > 6 h, temperatura fuera de rango, campos faltantes). |
| Anticipar | Vida útil restante, margen de riesgo (fin de vida útil − ETA) y semáforo VERDE/AMARILLO/ROJO/NEGRO; USD expuestos por embarque e importador; concentración por buque (> 25 %). |
| Decidir | Comparador de 5 opciones (esperar, transbordo, redestinar, venta anticipada, seguro) con USD recuperables, costo, **punto de no retorno** con cuenta regresiva y supuestos visibles. Protocolo de contingencia con plazos y bitácora de evidencia exportable. |

### Pantallas

1. **Panel general**: KPIs (embarques activos, contenedores en riesgo, USD expuestos, alertas abiertas, tiempo medio de detección), mapa y alertas priorizadas.
2. **Detalle de embarque**: ruta, línea de tiempo (zarpe → hoy → ETA original → ETA nueva → fin de vida útil → punto de no retorno), tabla de contenedores con semáforo y gráficos de telemetría.
3. **Centro de alertas**: tipo, severidad, hora de detección (y de inicio de la condición), responsable y estado (nueva / en gestión / cerrada).
4. **Módulo de decisión**: comparador de opciones en USD con su fecha límite; permite registrar la decisión y su justificación.
5. **Protocolo de contingencia**: checklist por fases (0-24 h, 24-48 h, día 2-7, continuo) que se activa automáticamente.
6. **Exposición y seguros** (vista de Finanzas): USD por importador, concentración por buque, pólizas y plazos de aviso.
7. **Bitácora de evidencia**: registro con sello de tiempo, encadenado por hash, exportable a CSV y a PDF (impresión).
8. **Configuración**: umbrales del semáforo, vida útil por producto, rangos de temperatura y supuestos de decisión.
9. **▶ Caso Saltoro**: modo demo que reproduce el caso con un reloj simulado.

### Roles (selector en la cabecera)

| Rol | Vista inicial | Foco |
|---|---|---|
| Analista de logística | Panel general | Monitorear, detectar y escalar |
| Gerente comercial | Módulo de decisión | Renegociar, redestinar o vender con descuento |
| Gerencia / Finanzas | Exposición y seguros | USD expuestos, seguro y evidencia para reclamos |

## 3. Arquitectura

```
src/
├── domain/      Lógica pura y testeada (sin React): navegación/ETA, vida útil y semáforo,
│                validación, exposición, decisión y punto de no retorno, protocolo, bitácora, motor
├── data/        JSON simulados: embarques, contenedores, perfiles de telemetría, pólizas, mercados
├── services/    Capa que imita una API (FuenteDatos) + persistencia (localStorage) + exportación
├── state/       Contexto global: datos, configuración, rol, reloj simulado y acciones del usuario
├── components/  Mapa (Leaflet), gráficos (Recharts), semáforo, línea de tiempo, tarjetas…
└── pages/       Una página por pantalla
scripts/generar-datos.mjs   Generador determinista de contenedores y telemetría
```

**Stack:** React 18 + Vite + TypeScript, Tailwind CSS, Leaflet (react-leaflet) con tiles de OpenStreetMap, Recharts, Vitest. Sin backend.

**Principio clave:** toda la evaluación es una **función pura del reloj** — `evaluarFlota(datos, ahora, configuración)`. Por eso el modo demo solo mueve el reloj, y el motor **no conoce eventos futuros**: antes del 13-ene el Saltoro está en verde, igual que lo habría visto un sistema real.

**Para conectar fuentes reales** basta con escribir otra implementación de la interfaz `FuenteDatos` (`src/services/fuenteDatos.ts`) y asignarla en `src/services/api.ts`. La interfaz y el dominio no cambian.

### Flujo de información

```mermaid
flowchart LR
    subgraph F[Fuentes de datos]
        AIS[AIS: posición y velocidad]
        NAV[Naviera: ETA informada]
        TEL[Telemetría reefer: T°, HR, O₂/CO₂, energía]
        ERP[ERP: contenedores, cosecha, valor FOB, importador]
        POL[Pólizas y mercados alternativos]
    end
    subgraph V[Validación]
        V1[ETA naviera vs. calculada > 24 h]
        V2[Sin señal > 6 h]
        V3[Temperatura fuera de rango]
        V4[Campos faltantes]
    end
    subgraph M[Motor de riesgo]
        M1[Vida útil restante]
        M2[Margen = fin vida útil − ETA]
        M3[Semáforo]
        M4[USD expuestos y concentración]
    end
    A[Alertas priorizadas<br/>+ protocolo automático]
    D[Decisión<br/>opciones en USD + punto de no retorno]
    E[(Bitácora de evidencia<br/>CSV / PDF, hash encadenado)]

    AIS --> V1
    NAV --> V1
    TEL --> V2 & V3
    ERP --> V4
    V --> M
    POL --> D
    M --> A --> D --> E
    A --> E
    TEL -. instantánea diaria .-> E
```

### Lógica central (`src/domain`)

| Regla | Implementación |
|---|---|
| Vida útil restante = vida útil estimada − días desde la cosecha | `vidaUtil.ts` → `vidaUtilRestante` |
| Margen = fin de vida útil − ETA calculada | `vidaUtil.ts` → `margenRiesgo` |
| Semáforo: VERDE > 7 · AMARILLO 3-7 · ROJO < 3 · NEGRO si la ETA supera el fin de la vida útil (umbrales configurables) | `vidaUtil.ts` → `clasificarSemaforo` |
| ETA calculada por posición y velocidad; con el buque detenido supone N días de reparación | `navegacion.ts` → `calcularEta` |
| Validación (ETA, señal, temperatura, campos) | `validacion.ts` |
| Punto de no retorno = fin de vida útil − (días de ejecución de la alternativa + días mínimos para vender) | `decision.ts` → `puntoNoRetorno` |
| USD expuestos por embarque, importador y total; concentración > 25 % | `exposicion.ts` |
| Protocolo con plazos (el aviso a la aseguradora respeta el plazo de la póliza) | `protocolo.ts` |
| Bitácora con hash encadenado y exportación CSV | `bitacora.ts`, `evidencia.ts` |

## 4. Cómo ejecutar

Requisitos: Node.js 18 o superior.

```bash
npm install
```

```bash
npm run dev
```

Abra la URL que muestra Vite (normalmente http://localhost:5173).

Otros comandos:

```bash
npm test
```

```bash
npm run build
```

```bash
node scripts/generar-datos.mjs
```

(El último regenera los JSON de contenedores y telemetría con una semilla fija.)

> El mapa usa tiles de OpenStreetMap. Si no cargan (sin Internet, o en un visor que bloquea imágenes externas), dibuja un contorno de continentes incluido en la app (Natural Earth 1:110m, paquete `world-atlas`).
>
> Publicación: cada push a `main` ejecuta las pruebas, construye la app y la publica en GitHub Pages (`.github/workflows/pages.yml`). La compilación usa rutas relativas (`base: './'`), así que `dist/` funciona en cualquier subcarpeta.

## 5. Guion de demo (3 minutos)

| Tiempo | Acción | Mensaje |
|---|---|---|
| 0:00 | Abrir **▶ Caso Saltoro**. Mostrar el banner académico. | "40 contenedores, US$ 3,5 M de nuestra exportadora en un solo buque; el sistema ya alerta que concentra el 34 % de la temporada." |
| 0:20 | **Reproducir desde el zarpe** a 48 h/s. | "Día 0 a 16: todo en verde, margen holgado." |
| 0:35 | Pausa automática en la **falla (día 17)**. | "En ~2 h el AIS muestra velocidad cero. El sistema recalcula la ETA, detecta que la de la naviera ya no cuadra, pasa a AMARILLO y activa el protocolo. La naviera recién actualizará su ETA 3 días después." |
| 1:00 | Abrir **módulo de decisión**. | "Cinco opciones en USD, cada una con su fecha límite. El transbordo recupera ~US$ 2,85 M, pero su punto de no retorno vence en menos de 4 días. Ojo: la póliza **excluye el retraso**; el seguro no nos salvará." |
| 1:30 | **Registrar** el transbordo con una justificación. Mostrar el **Protocolo** (aviso a la aseguradora en 72 h). | "Queda en la bitácora con sello de tiempo: evidencia para reclamos." |
| 2:00 | Volver a la demo y **saltar** a "PNR transbordo vencido", "Semáforo ROJO" y "NEGRO". | "Cada día de espera cierra una puerta: así se pierde el valor sin que falle un solo reefer." |
| 2:30 | **Arribo real (día 52)** y la comparación final. | "Sin sistema: −US$ 3,53 M. Con sistema: detección 35 días antes del arribo y ~US$ 2,85 M potencialmente recuperables." |
| 2:50 | Cambiar el **rol** a Finanzas. | "Misma app, otra vista inicial: exposición, seguros y evidencia." |

## 6. Supuestos

Todos son editables en **Configuración** y se marcan como `SUPUESTO` en la interfaz.

- Vida útil comercial desde la cosecha: **cereza 40 días**, **arándano 50 días** (si el packing no informa el dato del lote).
- Se exigen **3 días** de vida útil al llegar para poder comercializar.
- Al detectar una detención, la ETA supone **7 días de reparación**; después la ETA se corre día a día.
- Probabilidad de reparar a tiempo: 50 % (valor esperado de "esperar").
- Transbordo: 3 días de movilización + 2 días de operación; US$ 150.000 fijos + US$ 4.500 por contenedor; 10 % de merma.
- Venta anticipada: 45 % de descuento; el comprador exige 10 días de vida útil restante; 2 % de gastos.
- Mercados alternativos: precios relativos y costos de desvío ilustrativos.
- Latencia de detección: AIS satelital ≈ 2 h; ciclo de validación horario.
- Valor expuesto = valor FOB de los contenedores con semáforo distinto de verde.
- El escenario Saltoro usa las fechas públicas del caso; los 40 contenedores, valores, importadores y pólizas de la exportadora son **ficticios**. Los demás buques, navieras e importadores también son ficticios.

## 7. Limitaciones

- **Datos simulados**: posiciones, telemetría y valores son generados; las cifras en USD son ilustrativas.
- **Vida útil estimada**: depende de la variedad, la condición de cosecha, la atmósfera controlada y la cadena de frío. Un error de pocos días cambia el semáforo; idealmente se calibra por lote con datos del packing y de calidad en destino.
- **Dependencia de fuentes externas**: el AIS puede tener vacíos de cobertura o datos falsos (spoofing), y la telemetría de la naviera puede no estar disponible por contrato. La ETA de la naviera puede ser optimista.
- **Falsas alarmas**: una detención breve (fondeo, espera de práctico, clima) puede disparar alertas. Los umbrales configurables y la gestión de estados (en gestión / cerrada) mitigan el ruido, pero se requiere ajuste con datos históricos.
- **Modelo de decisión simplificado**: valores esperados con supuestos fijos; no modela la capacidad real de buques de reemplazo, permisos fitosanitarios de cada mercado, cláusulas contractuales (Incoterms) ni avería gruesa.
- **Confidencialidad**: valores FOB, importadores y precios son información comercial sensible. Este MVP guarda en `localStorage` sin cifrado ni control de acceso; un producto real necesita autenticación, permisos por rol y registros de auditoría.
- **Integridad de la evidencia**: el hash encadenado (FNV-1a) es didáctico; en producción se usaría SHA-256, almacenamiento inmutable y sellos de tiempo confiables.
- **Sin backend**: el estado se guarda solo en el navegador del usuario; no hay colaboración multiusuario.

## 8. Próximos pasos

1. **API AIS real** (p. ej. un proveedor satelital) para posición y velocidad, con detección de detenciones y velocidad anómala.
2. **Telemetría de la naviera** (API de reefers remotos) en lugar de los perfiles simulados.
3. **Notificaciones por correo y WhatsApp** al responsable de cada alerta, con escalamiento si no se gestiona en un plazo.
4. Integración con el ERP para contenedores, valores e importadores.
5. Calibrar la vida útil por variedad y lote con datos históricos de calidad en destino.
6. Backend con autenticación, roles, auditoría y bitácora inmutable.
7. Analítica de temporada: concentración por naviera y ruta, y simulación de escenarios ("¿qué pasa si este buque se detiene X días?").

## 9. Pruebas

`npm test` ejecuta 68 pruebas unitarias en Vitest:

- `vidaUtil.test.ts`: vida útil restante, fin de vida útil, margen y umbrales del semáforo.
- `validacion.test.ts`: discrepancia de ETA, sin señal, temperatura y campos faltantes.
- `decision.test.ts`: punto de no retorno de cada alternativa, USD recuperables y la exclusión por retraso del seguro.
- `navegacion.test.ts`: posición, detenciones, ETA y que el motor no "conozca el futuro".
- `exposicion.test.ts`, `protocolo.test.ts`: USD expuestos, concentración, plazos del protocolo y hash de la bitácora.
- `motor.test.ts`: integración del escenario Saltoro (verde → amarillo → rojo → negro; detección antes que la naviera).
