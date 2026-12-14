import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NoEncontrado } from './no-encontrado';

// Pruebas de la pagina NoEncontrado
describe('NoEncontrado', () => {
  it('muestra el 404 con un enlace al inicio', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NoEncontrado);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Página no encontrada');
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/inicio');
  });
});
