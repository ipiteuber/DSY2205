import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATEGORIAS_API, TEMAS_API, URL_FORO, iniciarSesionComo } from '../../../../testing/datos-prueba';
import { fallarPeticiones } from '../../../../testing/errores-api';
import { responderForo } from '../../../../testing/respuestas-api';
import { MisTemas } from './mis-temas';

// Pruebas de la pagina MisTemas
describe('MisTemas', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  function crear(idUsuario: number | null, eliminado?: string): ComponentFixture<MisTemas> {
    iniciarSesionComo(idUsuario);
    const fixture = TestBed.createComponent(MisTemas);
    if (eliminado) fixture.componentRef.setInput('eliminado', eliminado);
    fixture.detectChanges();
    return fixture;
  }

  function texto(fixture: ComponentFixture<MisTemas>): string {
    return fixture.nativeElement.textContent as string;
  }

  it('lista los temas del usuario con sus visitas', () => {
    const fixture = crear(3);
    responderForo(http);
    fixture.detectChanges();
    expect(texto(fixture)).toContain('1 tema publicado');
    expect(fixture.componentInstance.totalVisitas()).toBe(12);
    expect(texto(fixture)).toContain('Tecnología');
    expect(fixture.componentInstance.nombreCategoria(99)).toBe('');
  });

  it('usa el plural y marca los temas baneados', () => {
    const fixture = crear(3);
    http.expectOne(`${URL_FORO}/categorias`).flush(CATEGORIAS_API);
    http.expectOne(`${URL_FORO}/temas`).flush([TEMAS_API[0], { ...TEMAS_API[1], idUsuario: 3 }]);
    http.expectOne(`${URL_FORO}/temas/baneados`).flush([{ ...TEMAS_API[1], id: 5, idUsuario: 3, estado: 'BANEADO' }]);
    http.expectOne(`${URL_FORO}/comentarios`).flush([]);
    fixture.detectChanges();
    expect(texto(fixture)).toContain('3 temas publicados');
    expect(texto(fixture)).toContain('Baneado');
  });

  it('muestra el aviso cuando viene de eliminar un tema', () => {
    const fixture = crear(3, '1');
    responderForo(http);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-success').textContent).toContain('Tema eliminado correctamente.');
  });

  it('sin sesion o sin temas muestra el estado vacio', () => {
    const fixture = crear(null);
    responderForo(http);
    fixture.detectChanges();
    expect(fixture.componentInstance.temas()).toEqual([]);
    expect(texto(fixture)).toContain('Todavía no has publicado temas.');
  });

  it('elimina un tema con DELETE en ms-foro si se confirma', () => {
    const fixture = crear(3);
    responderForo(http);
    spyOn(window, 'confirm').and.returnValue(true);
    fixture.componentInstance.eliminar(fixture.componentInstance.temas()[0]);
    const req = http.expectOne(`${URL_FORO}/temas/1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    fixture.detectChanges();
    expect(fixture.componentInstance.temas()).toEqual([]);
    expect(texto(fixture)).toContain('Tema eliminado correctamente.');
  });

  it('no elimina nada si se cancela la confirmacion', () => {
    const fixture = crear(3);
    responderForo(http);
    spyOn(window, 'confirm').and.returnValue(false);
    fixture.componentInstance.eliminar(fixture.componentInstance.temas()[0]);
    expect(fixture.componentInstance.temas().length).toBe(1);
  });

  it('muestra el error si el DELETE falla', () => {
    const fixture = crear(3);
    responderForo(http);
    spyOn(window, 'confirm').and.returnValue(true);
    fixture.componentInstance.eliminar(fixture.componentInstance.temas()[0]);
    http.expectOne(`${URL_FORO}/temas/1`).flush({ mensaje: 'No existe el tema' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('No existe el tema.');
  });

  it('muestra un error si no puede cargar los temas', () => {
    const fixture = crear(3);
    fallarPeticiones(http);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('No se pudo conectar');
  });
});
