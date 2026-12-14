import { HttpErrorResponse } from '@angular/common/http';
import { mensajeError } from './mensaje-error';

describe('mensajeError', () => {
  it('avisa cuando no hay conexion con el microservicio', () => {
    const error = new HttpErrorResponse({ status: 0 });
    expect(mensajeError(error)).toContain('No se pudo conectar con el servidor');
  });

  it('usa el mensaje que manda el backend y le agrega el punto final', () => {
    const error = new HttpErrorResponse({ status: 409, error: { mensaje: 'El email ya está registrado' } });
    expect(mensajeError(error)).toBe('Error: El email ya está registrado.');
  });

  it('no repite el punto si el mensaje ya lo trae', () => {
    const error = new HttpErrorResponse({ status: 400, error: { mensaje: 'Datos inválidos.' } });
    expect(mensajeError(error)).toBe('Error: Datos inválidos.');
  });

  it('muestra el codigo cuando el backend no manda mensaje', () => {
    const error = new HttpErrorResponse({ status: 500, error: null });
    expect(mensajeError(error)).toBe('Error: El servidor respondió con el código 500.');
  });

  it('ignora un mensaje vacio', () => {
    const error = new HttpErrorResponse({ status: 404, error: { mensaje: '   ' } });
    expect(mensajeError(error)).toBe('Error: El servidor respondió con el código 404.');
  });

  it('devuelve el texto de un Error lanzado por el frontend', () => {
    expect(mensajeError(new Error('Error: Código inválido.'))).toBe('Error: Código inválido.');
  });

  it('tiene un mensaje generico para errores desconocidos', () => {
    expect(mensajeError('algo raro')).toBe('Error: Ocurrió un problema inesperado.');
    expect(mensajeError(new Error(''))).toBe('Error: Ocurrió un problema inesperado.');
  });
});
