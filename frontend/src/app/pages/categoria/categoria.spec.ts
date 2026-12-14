import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { iniciarSesionComo } from '../../../testing/datos-prueba';
import { fallarPeticiones } from '../../../testing/errores-api';
import { responderForo, responderUsuarios } from '../../../testing/respuestas-api';
import { CategoriaPage } from './categoria';

// Pruebas de la pagina de una categoria
describe('CategoriaPage', () => {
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

  function crear(id: string, idUsuario = 3, responder = true): ComponentFixture<CategoriaPage> {
    iniciarSesionComo(idUsuario);
    const fixture = TestBed.createComponent(CategoriaPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    if (responder) {
      responderForo(http);
      responderUsuarios(http);
      fixture.detectChanges();
    }
    return fixture;
  }

  function texto(fixture: ComponentFixture<CategoriaPage>): string {
    return fixture.nativeElement.textContent as string;
  }

  it('un usuario normal solo ve los temas activos', () => {
    const fixture = crear('2');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Videojuegos');
    expect(texto(fixture)).toContain('1 tema');
    expect(texto(fixture)).not.toContain('Vista de moderación');
    expect(fixture.nativeElement.querySelectorAll('app-tema-card').length).toBe(1);
  });

  it('el moderador ve tambien los baneados y puede ordenar', () => {
    const fixture = crear('2', 2);
    const componente = fixture.componentInstance;
    expect(texto(fixture)).toContain('2 temas');
    expect(texto(fixture)).toContain('Vista de moderación');
    expect(componente.temas()[0].idTema).toBe(2);

    componente.cambiarOrden('visitas');
    expect(componente.temas().map((t) => t.idTema)).toEqual([2, 3]);
    componente.cambiarOrden('comentarios');
    expect(componente.temas().length).toBe(2);
    componente.cambiarOrden('recientes');
    expect(componente.temas()[0].idTema).toBe(2);
  });

  it('muestra el estado vacio de una categoria sin temas', () => {
    const fixture = crear('9');
    expect(texto(fixture)).toContain('Todavía no hay temas en esta categoría.');
  });

  it('avisa si la categoria no existe solo despues de cargar', () => {
    const fixture = crear('99', 3, false);
    expect(texto(fixture)).not.toContain('no existe');
    responderForo(http);
    responderUsuarios(http);
    fixture.detectChanges();
    expect(texto(fixture)).toContain('La categoría que buscas no existe.');
  });

  it('muestra un error si ms-foro no responde', () => {
    const fixture = crear('1', 3, false);
    fallarPeticiones(http, 500);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('Falla de prueba.');
  });
});
