import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { URL_FORO, URL_USUARIOS, iniciarSesionComo } from '../../../testing/datos-prueba';
import { fallarPeticiones } from '../../../testing/errores-api';
import { responderForo, responderUsuarios } from '../../../testing/respuestas-api';
import { Inicio } from './inicio';

// Pruebas de la pagina Inicio
describe('Inicio', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Inicio>;

  beforeEach(() => {
    iniciarSesionComo(3);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Inicio);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  function texto(): string {
    return fixture.nativeElement.textContent as string;
  }

  it('carga categorias, temas y usuarios desde las APIs', async () => {
    responderForo(http);
    responderUsuarios(http);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(texto()).toContain('Hola, Juan Pérez');
    expect(fixture.nativeElement.querySelectorAll('.categoria-card').length).toBe(3);
    expect(fixture.componentInstance.estadisticas().map((e) => e.valor)).toEqual([2, 2, 3]);
    expect(fixture.componentInstance.recientes().length).toBe(2);
    expect(fixture.componentInstance.populares()[0].idTema).toBe(2);
    expect(texto()).toContain('1 tema');
    expect(texto()).toContain('0 temas');
    expect(fixture.componentInstance.nombreCategoria(2)).toBe('Videojuegos');
    expect(fixture.componentInstance.nombreCategoria(99)).toBe('');
  });

  it('avisa cuando todavia no hay temas', () => {
    http.expectOne(`${URL_FORO}/categorias`).flush([]);
    http.expectOne(`${URL_FORO}/temas`).flush([]);
    http.expectOne(`${URL_FORO}/temas/baneados`).flush([]);
    http.expectOne(`${URL_FORO}/comentarios`).flush([]);
    http.expectOne(`${URL_USUARIOS}/usuarios`).flush([]);
    fixture.detectChanges();
    expect(texto()).toContain('Aún no hay temas publicados.');
  });

  it('muestra un error si los microservicios no responden', () => {
    fallarPeticiones(http);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('No se pudo conectar');
  });

  it('la busqueda rapida navega a buscar con el texto', () => {
    responderForo(http);
    responderUsuarios(http);
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    const componente = fixture.componentInstance as any;
    componente.textoBusqueda.set('  python ');
    componente.buscar();
    expect(router.navigate).toHaveBeenCalledWith(['/buscar'], { queryParams: { q: 'python' } });
    componente.textoBusqueda.set('   ');
    componente.buscar();
    expect(router.navigate).toHaveBeenCalledWith(['/buscar'], { queryParams: {} });
  });
});
