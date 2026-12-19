// Descarga de archivos generados en el navegador.
export function descargarTexto(nombre: string, contenido: string, tipo = 'text/csv;charset=utf-8') {
  try {
    const blob = new Blob([contenido], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    console.error('No se pudo exportar el archivo', e);
  }
}
