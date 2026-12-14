import { HttpTestingController } from '@angular/common/http/testing';
import { SIN_CONEXION } from './respuestas-api';

// Hace fallar la primera peticion pendiente y descarta el resto (forkJoin cancela las demas)
export function fallarPeticiones(http: HttpTestingController, status = 0): void {
  const pendientes = http.match(() => true);
  if (status === 0) {
    pendientes[0].error(SIN_CONEXION);
  } else {
    pendientes[0].flush({ mensaje: 'Falla de prueba' }, { status, statusText: 'Error' });
  }
}
