// Estado global de la aplicación: datos, configuración, rol, reloj de simulación y acciones del usuario.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Configuracion, DatosBase, Rol } from '../domain/tipos';
import { CONFIG_POR_DEFECTO, normalizarConfiguracion } from '../domain/configuracion';
import { evaluarFlota, type EvaluacionFlota } from '../domain/motor';
import type { EntradaBitacora, TipoEntrada } from '../domain/bitacora';
import { NOMBRE_ROL, type DecisionRegistrada, type EstadoAlerta, type GestionAlerta } from '../domain/evidencia';
import { api } from '../services/api';
import { borrarTodo, guardar, leer } from '../services/persistencia';
import { MS_HORA } from '../domain/fechas';

/** Reloj por defecto: 14-ene-2025 12:00 UTC (≈ 32 h después de la falla del Saltoro). */
export const AHORA_POR_DEFECTO = new Date('2025-01-14T12:00:00Z');

interface Estado {
  datos: DatosBase | null;
  error: string | null;
  flota: EvaluacionFlota | null;
  config: Configuracion;
  setConfig: (c: Configuracion) => void;
  rol: Rol;
  setRol: (r: Rol) => void;
  // Reloj de simulación
  ahora: Date;
  setAhora: (d: Date) => void;
  reproduciendo: boolean;
  setReproduciendo: (v: boolean) => void;
  /** Horas simuladas por segundo real. */
  velocidad: number;
  setVelocidad: (v: number) => void;
  // Acciones del usuario (persistidas)
  gestion: Record<string, GestionAlerta>;
  cambiarGestion: (alertaId: string, titulo: string, embarqueId: string, estado: EstadoAlerta, responsable: Rol) => void;
  tareasCompletadas: Record<string, string>;
  completarTarea: (embarqueId: string, tareaId: string, texto: string, completar: boolean) => void;
  decisiones: DecisionRegistrada[];
  registrarDecision: (d: Omit<DecisionRegistrada, 'id' | 'fecha' | 'rol'>) => void;
  registros: EntradaBitacora[];
  registrar: (tipo: TipoEntrada, descripcion: string, embarqueId?: string) => void;
  reiniciarEstado: () => void;
}

const Ctx = createContext<Estado | null>(null);

let contador = 0;
const nuevoId = (p: string) => `${p}-${Date.now().toString(36)}-${(contador++).toString(36)}`;

export function AppProvider({ children }: { children: ReactNode }) {
  const [datos, setDatos] = useState<DatosBase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfigState] = useState<Configuracion>(() => normalizarConfiguracion(leer('config', CONFIG_POR_DEFECTO)));
  const [rol, setRolState] = useState<Rol>(() => leer<Rol>('rol', 'analista'));
  const [ahora, setAhora] = useState<Date>(AHORA_POR_DEFECTO);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [velocidad, setVelocidad] = useState(6);
  const [gestion, setGestion] = useState<Record<string, GestionAlerta>>(() => leer('gestion', {}));
  const [tareasCompletadas, setTareas] = useState<Record<string, string>>(() => leer('tareas', {}));
  const [decisiones, setDecisiones] = useState<DecisionRegistrada[]>(() => leer('decisiones', []));
  const [registros, setRegistros] = useState<EntradaBitacora[]>(() => leer('registros', []));

  useEffect(() => {
    api.cargarDatosBase().then(setDatos).catch((e) => setError(String(e)));
  }, []);

  // Persistencia.
  useEffect(() => guardar('config', config), [config]);
  useEffect(() => guardar('rol', rol), [rol]);
  useEffect(() => guardar('gestion', gestion), [gestion]);
  useEffect(() => guardar('tareas', tareasCompletadas), [tareasCompletadas]);
  useEffect(() => guardar('decisiones', decisiones), [decisiones]);
  useEffect(() => guardar('registros', registros), [registros]);

  // Reloj de simulación: avanza `velocidad` horas por segundo real.
  const ultimoTick = useRef<number>(0);
  useEffect(() => {
    if (!reproduciendo) return;
    ultimoTick.current = performance.now();
    const id = setInterval(() => {
      const t = performance.now();
      const dt = (t - ultimoTick.current) / 1000;
      ultimoTick.current = t;
      setAhora((a) => new Date(a.getTime() + dt * velocidad * MS_HORA));
    }, 200);
    return () => clearInterval(id);
  }, [reproduciendo, velocidad]);

  const flota = useMemo(() => (datos ? evaluarFlota(datos, ahora, config) : null), [datos, ahora, config]);

  const ahoraRef = useRef(ahora);
  ahoraRef.current = ahora;
  const rolRef = useRef(rol);
  rolRef.current = rol;

  const registrar = useCallback((tipo: TipoEntrada, descripcion: string, embarqueId?: string) => {
    setRegistros((r) => [
      ...r,
      { id: nuevoId('U'), fecha: ahoraRef.current.toISOString(), tipo, embarqueId, descripcion, autor: NOMBRE_ROL[rolRef.current] },
    ]);
  }, []);

  const cambiarGestion = useCallback<Estado['cambiarGestion']>(
    (alertaId, titulo, embarqueId, estado, responsable) => {
      setGestion((g) => ({ ...g, [alertaId]: { estado, responsable, fecha: ahoraRef.current.toISOString() } }));
      const etiqueta = { nueva: 'Nueva', en_gestion: 'En gestión', cerrada: 'Cerrada' }[estado];
      registrar('gestion', `Alerta "${titulo}" → ${etiqueta}; responsable: ${NOMBRE_ROL[responsable]}.`, embarqueId);
    },
    [registrar],
  );

  const completarTarea = useCallback<Estado['completarTarea']>(
    (embarqueId, tareaId, texto, completar) => {
      const clave = `${embarqueId}:${tareaId}`;
      setTareas((t) => {
        const n = { ...t };
        if (completar) n[clave] = ahoraRef.current.toISOString();
        else delete n[clave];
        return n;
      });
      registrar('protocolo', `${completar ? 'Tarea completada' : 'Tarea reabierta'}: ${texto}`, embarqueId);
    },
    [registrar],
  );

  const registrarDecision = useCallback<Estado['registrarDecision']>(
    (d) => {
      const dec: DecisionRegistrada = { ...d, id: nuevoId('D'), fecha: ahoraRef.current.toISOString(), rol: rolRef.current };
      setDecisiones((ds) => [...ds, dec]);
      registrar(
        'decision',
        `Decisión: ${d.titulo}. USD netos estimados ${Math.round(d.netoUsd).toLocaleString('es-CL')}. Justificación: ${d.justificacion || '(sin comentario)'}`,
        d.embarqueId,
      );
    },
    [registrar],
  );

  const setConfig = useCallback(
    (c: Configuracion) => {
      setConfigState(c);
    },
    [],
  );

  const reiniciarEstado = useCallback(() => {
    borrarTodo();
    setGestion({});
    setTareas({});
    setDecisiones([]);
    setRegistros([]);
    setConfigState(CONFIG_POR_DEFECTO);
  }, []);

  const valor: Estado = {
    datos, error, flota, config, setConfig, rol, setRol: setRolState,
    ahora, setAhora, reproduciendo, setReproduciendo, velocidad, setVelocidad,
    gestion, cambiarGestion, tareasCompletadas, completarTarea, decisiones, registrarDecision,
    registros, registrar, reiniciarEstado,
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useApp(): Estado {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return v;
}
