import { HttpErrorResponse } from '@angular/common/http';

// Convierte el error de una llamada a la API en un mensaje para mostrar en pantalla
export function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Error: No se pudo conectar con el servidor. Revisa que los microservicios estén corriendo.';
    }
    const mensaje = error.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje.trim()) {
      return `Error: ${mensaje.trim().replace(/\.$/, '')}.`;
    }
    return `Error: El servidor respondió con el código ${error.status}.`;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Error: Ocurrió un problema inesperado.';
}
