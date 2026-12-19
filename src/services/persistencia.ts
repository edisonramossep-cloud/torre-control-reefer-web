// Persistencia opcional en localStorage. Todo va envuelto en try/catch: si el navegador
// bloquea el almacenamiento (modo privado, cuota llena), la app sigue funcionando en memoria.
const PREFIJO = 'torre-reefer:v1:';

export function leer<T>(clave: string, porDefecto: T): T {
  try {
    const crudo = localStorage.getItem(PREFIJO + clave);
    return crudo ? (JSON.parse(crudo) as T) : porDefecto;
  } catch {
    return porDefecto;
  }
}

export function guardar<T>(clave: string, valor: T): void {
  try {
    localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
  } catch {
    /* sin persistencia: se ignora */
  }
}

export function borrarTodo(): void {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIJO))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* sin persistencia: se ignora */
  }
}
