import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { iniciarSesionComo } from '../../../testing/datos-prueba';
import { Navbar } from './navbar';

// Pruebas del componente Navbar
describe('Navbar', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    iniciarSesionComo(null);
    delete (window as any).bootstrap;
  });

  function crear(idUsuario: number | null) {
    iniciarSesionComo(idUsuario);
    const fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
    return fixture;
  }

  it('sin sesion muestra iniciar sesion y crear cuenta', () => {
    const fixture = crear(null);
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Iniciar sesión');
    expect(texto).toContain('Crear cuenta');
    expect(texto).not.toContain('Mis temas');
  });

  it('el admin ve moderacion y usuarios', () => {
    const fixture = crear(1);
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Moderación');
    expect(texto).toContain('Usuarios');
    expect(texto).toContain('admin');
    expect(fixture.nativeElement.querySelector('.avatar').textContent).toBe('A');
  });

  it('el moderador ve moderacion pero no usuarios', () => {
    const texto = crear(2).nativeElement.textContent as string;
    expect(texto).toContain('Moderación');
    expect(texto).not.toContain('Usuarios');
  });

  it('un usuario normal no ve las opciones de moderacion', () => {
    const texto = crear(3).nativeElement.textContent as string;
    expect(texto).toContain('Publicar tema');
    expect(texto).not.toContain('Moderación');
  });

  it('cerrar sesion borra la sesion y vuelve al login', () => {
    const fixture = crear(3);
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('.dropdown-item.text-danger');
    boton.click();
    expect(TestBed.inject(AuthService).estaLogueado()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('cierra el menu colapsado de bootstrap si existe', () => {
    const hide = jasmine.createSpy('hide');
    const getInstance = jasmine.createSpy('getInstance').and.returnValue({ hide });
    (window as any).bootstrap = { Collapse: { getInstance } };
    const fixture = crear(null);
    fixture.componentInstance.cerrarMenu();
    expect(getInstance).toHaveBeenCalledWith(fixture.nativeElement.querySelector('#menuPrincipal'));
    expect(hide).toHaveBeenCalled();
  });

  it('no falla si bootstrap no tiene una instancia del menu', () => {
    (window as any).bootstrap = { Collapse: { getInstance: () => null } };
    const fixture = crear(null);
    expect(() => fixture.componentInstance.cerrarMenu()).not.toThrow();
  });

  it('no hace nada sin bootstrap o antes de dibujar el menu', () => {
    iniciarSesionComo(null);
    const sinDibujar = TestBed.createComponent(Navbar);
    expect(() => sinDibujar.componentInstance.cerrarMenu()).not.toThrow();
    const fixture = crear(null);
    expect(() => fixture.componentInstance.cerrarMenu()).not.toThrow();
  });
});
