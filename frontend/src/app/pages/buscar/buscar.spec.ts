import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TEMAS_API, URL_FORO, iniciarSesionComo } from '../../../testing/datos-prueba';
import { fallarPeticiones } from '../../../testing/errores-api';
import { SIN_CONEXION, responderForo, responderUsuarios } from '../../../testing/respuestas-api';
import { Buscar } from './buscar';

// Pruebas de la pagina Buscar
describe('Buscar', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    iniciarSesionComo(3);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  function crear(q?: string): ComponentFixture<Buscar> {
    const fixture = TestBed.createComponent(Buscar);
    if (q !== undefined) fixture.componentRef.setInput('q', q);
    fixture.detectChanges();
    responderForo(http);
    responderUsuarios(http);
    fixture.detectChanges();
    return fixture;
  }

  function busqueda(): TestRequest {
    return http.expectOne((req) => req.url === `${URL_FORO}/temas/buscar`);
  }

  function texto(fixture: ComponentFixture<Buscar>): string {
    return fixture.nativeElement.textContent as string;
  }

  it('parte sin resultados y pidiendo un texto', () => {
    const fixture = crear();
    expect(texto(fixture)).toContain('Escribe al menos 2 caracteres y presiona Buscar.');
    expect(fixture.nativeElement.querySelectorAll('#categoria option').length).toBe(4);
  });

  it('no consulta la API si el texto es muy corto', () => {
    const fixture = crear();
    fixture.componentInstance.form.controls.texto.setValue('a');
    fixture.componentInstance.buscar();
    expect(fixture.componentInstance.form.controls.texto.touched).toBeTrue();
  });

  it('busca altiro cuando llega ?q= desde el inicio', () => {
    const fixture = crear('Python');
    const req = busqueda();
    expect(req.request.params.get('texto')).toBe('Python');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button[type=submit]').textContent).toContain('Buscando...');
    req.flush([TEMAS_API[0]]);
    fixture.detectChanges();
    expect(texto(fixture)).toContain('1 resultado para');
    expect(texto(fixture)).toContain('"Python"');
  });

  it('muestra varios resultados y los filtra por categoria', () => {
    const fixture = crear();
    const componente = fixture.componentInstance;
    componente.form.controls.texto.setValue('  juegos ');
    componente.buscar();
    busqueda().flush(TEMAS_API);
    fixture.detectChanges();
    expect(texto(fixture)).toContain('2 resultados para');
    expect(texto(fixture)).toContain('"juegos"');

    componente.form.controls.categoria.setValue('2');
    fixture.detectChanges();
    expect(componente.resultados().map((t) => t.idTema)).toEqual([2]);

    componente.form.controls.categoria.setValue('9');
    fixture.detectChanges();
    expect(texto(fixture)).toContain('No encontramos temas que coincidan con tu búsqueda.');
  });

  it('muestra un error si la busqueda falla', () => {
    const fixture = crear();
    fixture.componentInstance.form.controls.texto.setValue('Python');
    fixture.componentInstance.buscar();
    busqueda().error(SIN_CONEXION);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('No se pudo conectar');
    expect(fixture.nativeElement.querySelector('button[type=submit]').textContent.trim()).toBe('Buscar');
  });

  it('muestra un error si no puede cargar las categorias', () => {
    const fixture = TestBed.createComponent(Buscar);
    fixture.detectChanges();
    fallarPeticiones(http);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger')).not.toBeNull();
  });
});
