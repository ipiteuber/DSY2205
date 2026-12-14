import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Footer } from './footer';

// Pruebas del componente Footer
describe('Footer', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('muestra el anio actual y los enlaces', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(fixture.componentInstance.anio).toBe(new Date().getFullYear());
    expect(texto).toContain(`© ${new Date().getFullYear()} ForoDuoc`);
    expect(texto).toContain('Buscar temas');
  });
});
