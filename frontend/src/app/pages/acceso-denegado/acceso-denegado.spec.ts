import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { iniciarSesionComo } from '../../../testing/datos-prueba';
import { AccesoDenegado } from './acceso-denegado';

// Pruebas de la pagina AccesoDenegado
describe('AccesoDenegado', () => {
  afterEach(() => iniciarSesionComo(null));

  it('muestra el 403 con el rol del usuario', () => {
    iniciarSesionComo(3);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(AccesoDenegado);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('403');
    expect(texto).toContain('Acceso denegado');
    expect(fixture.nativeElement.querySelector('.rol-badge').textContent).toBe('Usuario');
  });
});
