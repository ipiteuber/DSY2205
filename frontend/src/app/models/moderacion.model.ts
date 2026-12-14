import { NormaApi } from './norma.model';

// Registro del historial de moderacion
export type TipoContenido = 'TEMA' | 'COMENTARIO';
export type AccionModeracion = 'BANEAR' | 'RESTAURAR';

export interface Moderacion {
  idModeracion: number;
  tipoContenido: TipoContenido;
  idContenido: number;
  idModerador: number;
  accion: AccionModeracion;
  idNorma: number | null;
  motivo: string;
  fecha: Date;
}

// Registro tal como lo devuelve ms-moderacion, con la norma completa
export interface ModeracionApi {
  id: number;
  tipoContenido: TipoContenido;
  idContenido: number;
  idModerador: number;
  accion: AccionModeracion;
  norma: NormaApi | null;
  motivo: string;
  fecha: string;
}
