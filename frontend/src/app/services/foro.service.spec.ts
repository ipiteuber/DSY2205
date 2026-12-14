import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { COMENTARIOS_API, TEMAS_API, URL_FORO } from '../../testing/datos-prueba';
import { responderForo } from '../../testing/respuestas-api';
import { ForoService } from './foro.service';

// Pruebas del servicio que consume la API de ms-foro
describe('ForoService', () => {
  let foro: ForoService;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    foro = TestBed.inject(ForoService);
    http = TestBed.inject(HttpTestingController);
    const promesa = firstValueFrom(foro.cargar(), { defaultValue: undefined });
    responderForo(http);
    await promesa;
  });

  afterEach(() => http.verify());

  it('carga categorias, temas activos, baneados y comentarios', () => {
    expect(foro.categorias().length).toBe(3);
    expect(foro.temas().length).toBe(3);
    expect(foro.temasActivos().length).toBe(2);
    expect(foro.comentarios().length).toBe(3);
    expect(foro.comentariosActivos().length).toBe(2);
  });

  it('agrega la imagen y el color de cada categoria', () => {
    expect(foro.categoria(1)?.imagen).toBe('img/categorias/tecnologia.svg');
    expect(foro.categoria(9)?.imagen).toBe('logo.svg');
    expect(foro.categoria(50)).toBeUndefined();
  });

  it('busca temas y comentarios por id', () => {
    expect(foro.tema(2)?.titulo).toBe('Mejores juegos indie');
    expect(foro.tema(99)).toBeUndefined();
    expect(foro.comentario(3)?.estado).toBe('BANEADO');
    expect(foro.comentario(99)).toBeUndefined();
  });

  it('filtra los temas segun quien los ve', () => {
    expect(foro.temasVisibles(true).length).toBe(3);
    expect(foro.temasVisibles(false).length).toBe(2);
    expect(foro.temasPorCategoria(2, true).map((t) => t.idTema)).toEqual([2, 3]);
    expect(foro.temasPorCategoria(2, false).map((t) => t.idTema)).toEqual([2]);
    expect(foro.temasDeUsuario(4).map((t) => t.idTema)).toEqual([3]);
  });

  it('ordena recientes por fecha y populares por visitas', () => {
    expect(foro.temasRecientes(1).map((t) => t.idTema)).toEqual([2]);
    expect(foro.temasPopulares(5).map((t) => t.visitas)).toEqual([30, 12]);
  });

  it('cuenta y ordena comentarios', () => {
    expect(foro.comentariosDeTema(1, false).map((c) => c.idComentario)).toEqual([1, 2]);
    expect(foro.comentariosDeTema(2, false).length).toBe(0);
    expect(foro.comentariosDeTema(2, true).length).toBe(1);
    expect(foro.contarComentarios(1)).toBe(2);
    expect(foro.contarTemasCategoria(2)).toBe(1);
  });

  it('busca en ms-foro con el texto como parametro', async () => {
    const promesa = firstValueFrom(foro.buscarTemas('  python '));
    const peticion = http.expectOne((r) => r.url === `${URL_FORO}/temas/buscar`);
    expect(peticion.request.params.get('texto')).toBe('python');
    peticion.flush([TEMAS_API[0], TEMAS_API[1]]);
    expect((await promesa).map((t) => t.idTema)).toEqual([2, 1]);
  });

  it('registra la visita con GET /temas/{id} y actualiza el contador', async () => {
    const promesa = firstValueFrom(foro.registrarVisita(1));
    http.expectOne(`${URL_FORO}/temas/1`).flush({ tema: { ...TEMAS_API[0], visitas: 13 }, totalComentarios: 2, comentarios: [] });
    await promesa;
    expect(foro.tema(1)?.visitas).toBe(13);
  });

  it('crea un tema con POST', async () => {
    const promesa = firstValueFrom(foro.crearTema({ titulo: ' Nuevo tema ', contenido: ' Contenido largo ', idCategoria: 1 }, 3));
    const peticion = http.expectOne(`${URL_FORO}/temas`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ titulo: 'Nuevo tema', contenido: 'Contenido largo', idCategoria: 1, idUsuario: 3 });
    peticion.flush({ ...TEMAS_API[0], id: 10, titulo: 'Nuevo tema' });
    expect((await promesa).idTema).toBe(10);
    expect(foro.tema(10)).toBeDefined();
  });

  it('edita un tema con PUT', async () => {
    const promesa = firstValueFrom(foro.actualizarTema(1, { titulo: 'Editado', contenido: 'Nuevo contenido', idCategoria: 2 }, 3));
    const peticion = http.expectOne(`${URL_FORO}/temas/1`);
    expect(peticion.request.method).toBe('PUT');
    peticion.flush({ ...TEMAS_API[0], titulo: 'Editado' });
    await promesa;
    expect(foro.tema(1)?.titulo).toBe('Editado');
  });

  it('elimina un tema con DELETE junto a sus comentarios', async () => {
    const promesa = firstValueFrom(foro.eliminarTema(1), { defaultValue: undefined });
    const peticion = http.expectOne(`${URL_FORO}/temas/1`);
    expect(peticion.request.method).toBe('DELETE');
    peticion.flush(null);
    await promesa;
    expect(foro.tema(1)).toBeUndefined();
    expect(foro.comentariosDeTema(1, true).length).toBe(0);
  });

  it('agrega un comentario con POST', async () => {
    const promesa = firstValueFrom(foro.agregarComentario(2, 3, '  Muy buen tema  '));
    const peticion = http.expectOne(`${URL_FORO}/temas/2/comentarios`);
    expect(peticion.request.body).toEqual({ contenido: 'Muy buen tema', idUsuario: 3 });
    peticion.flush({ ...COMENTARIOS_API[0], id: 20, idTema: 2 });
    await promesa;
    expect(foro.contarComentarios(2)).toBe(1);
  });

  it('elimina un comentario con DELETE', async () => {
    const promesa = firstValueFrom(foro.eliminarComentario(1), { defaultValue: undefined });
    http.expectOne(`${URL_FORO}/comentarios/1`).flush(null);
    await promesa;
    expect(foro.comentario(1)).toBeUndefined();
  });

  it('cambia el estado local despues de moderar', () => {
    foro.cambiarEstadoTema(1, 'BANEADO');
    foro.cambiarEstadoComentario(3, 'ACTIVO');
    expect(foro.tema(1)?.estado).toBe('BANEADO');
    expect(foro.tema(2)?.estado).toBe('ACTIVO');
    expect(foro.comentario(3)?.estado).toBe('ACTIVO');
    expect(foro.comentario(1)?.estado).toBe('ACTIVO');
  });
});
