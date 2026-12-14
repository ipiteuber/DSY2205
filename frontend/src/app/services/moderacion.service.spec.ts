import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MODERACIONES_API, NORMAS_API, URL_MODERACION, iniciarSesionComo } from '../../testing/datos-prueba';
import { responderForo, responderHistorial, responderNormas } from '../../testing/respuestas-api';
import { ForoService } from './foro.service';
import { ModeracionService } from './moderacion.service';

// Pruebas del servicio que consume la API de ms-moderacion
describe('ModeracionService', () => {
  let moderacion: ModeracionService;
  let foro: ForoService;
  let http: HttpTestingController;

  async function crear(idSesion: number | null): Promise<void> {
    iniciarSesionComo(idSesion);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    moderacion = TestBed.inject(ModeracionService);
    foro = TestBed.inject(ForoService);
    http = TestBed.inject(HttpTestingController);
    const promesa = firstValueFrom(foro.cargar(), { defaultValue: undefined });
    responderForo(http);
    await promesa;
  }

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  it('carga las normas y busca por id', async () => {
    await crear(2);
    const promesa = firstValueFrom(moderacion.cargarNormas());
    responderNormas(http);
    await promesa;
    expect(moderacion.normas().length).toBe(2);
    expect(moderacion.norma(2)?.titulo).toBe('Sin spam');
    expect(moderacion.norma(null)).toBeUndefined();
  });

  it('carga el historial ordenado del mas nuevo al mas antiguo', async () => {
    await crear(2);
    const promesa = firstValueFrom(moderacion.cargarHistorial());
    responderHistorial(http);
    await promesa;
    const historial = moderacion.historial();
    expect(historial.map((m) => m.idModeracion)).toEqual([3, 2, 1]);
    expect(historial[0].idNorma).toBeNull();
    expect(historial[2].idNorma).toBe(2);
  });

  it('banea un tema con POST y lo marca como baneado', async () => {
    await crear(2);
    const promesa = firstValueFrom(moderacion.banear('TEMA', 1, 1, '  Contenido ofensivo  '));
    const peticion = http.expectOne(`${URL_MODERACION}/moderacion/temas/1/banear`);
    expect(peticion.request.body).toEqual({ idModerador: 2, idNorma: 1, motivo: 'Contenido ofensivo' });
    peticion.flush({ ...MODERACIONES_API[0], id: 10, idContenido: 1, norma: NORMAS_API[0] });
    expect(await promesa).toBe('Tema baneado correctamente.');
    expect(foro.tema(1)?.estado).toBe('BANEADO');
    expect(moderacion.historial().some((m) => m.idModeracion === 10)).toBeTrue();
  });

  it('banea un comentario', async () => {
    await crear(1);
    const promesa = firstValueFrom(moderacion.banear('COMENTARIO', 1, 2, 'Spam'));
    http.expectOne(`${URL_MODERACION}/moderacion/comentarios/1/banear`).flush({ ...MODERACIONES_API[1], idContenido: 1 });
    expect(await promesa).toBe('Comentario baneado correctamente.');
    expect(foro.comentario(1)?.estado).toBe('BANEADO');
  });

  it('restaura un tema y un comentario sin norma', async () => {
    await crear(1);
    let promesa = firstValueFrom(moderacion.restaurar('TEMA', 3, 'Revisado'));
    const peticion = http.expectOne(`${URL_MODERACION}/moderacion/temas/3/restaurar`);
    expect(peticion.request.body).toEqual({ idModerador: 1, idNorma: null, motivo: 'Revisado' });
    peticion.flush({ ...MODERACIONES_API[2], tipoContenido: 'TEMA', idContenido: 3 });
    expect(await promesa).toBe('Tema restaurado correctamente.');
    expect(foro.tema(3)?.estado).toBe('ACTIVO');

    promesa = firstValueFrom(moderacion.restaurar('COMENTARIO', 3, 'Revisado'));
    http.expectOne(`${URL_MODERACION}/moderacion/comentarios/3/restaurar`).flush(MODERACIONES_API[2]);
    expect(await promesa).toBe('Comentario restaurado correctamente.');
    expect(foro.comentario(3)?.estado).toBe('ACTIVO');
  });

  it('propaga el 403 cuando un moderador intenta restaurar', async () => {
    await crear(2);
    const promesa = firstValueFrom(moderacion.restaurar('TEMA', 3, 'Revisado'));
    http
      .expectOne(`${URL_MODERACION}/moderacion/temas/3/restaurar`)
      .flush({ mensaje: 'Solo un ADMIN puede restaurar' }, { status: 403, statusText: 'Forbidden' });
    await expectAsync(promesa).toBeRejected();
    expect(foro.tema(3)?.estado).toBe('BANEADO');
  });

  it('no llama a la API si no hay sesion', async () => {
    await crear(null);
    await expectAsync(firstValueFrom(moderacion.banear('TEMA', 1, 1, 'Spam'))).toBeRejectedWithError(/Debes iniciar sesión/);
  });
});
