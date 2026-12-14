import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { URL_USUARIOS, USUARIOS_API, iniciarSesionComo } from '../testing/datos-prueba';
import { SIN_CONEXION } from '../testing/respuestas-api';
import { App } from './app';
import { appConfig } from './app.config';
import { routes } from './app.routes';

// Pruebas del componente raiz
describe('App', () => {
  let http: HttpTestingController;
  let router: Router;

  function crear(idSesion: number | null) {
    iniciarSesionComo(idSesion);
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  it('muestra el navbar, el contenido y el footer', () => {
    const fixture = crear(null);
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('app-navbar')).not.toBeNull();
    expect(html.querySelector('router-outlet')).not.toBeNull();
    expect(html.querySelector('app-footer')).not.toBeNull();
  });

  it('revisa la sesion guardada y la mantiene si el usuario sigue activo', () => {
    crear(3);
    http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush(USUARIOS_API[2]);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('vuelve al login si la cuenta fue desactivada', () => {
    crear(3);
    http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush({ ...USUARIOS_API[2], activo: false });
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('mantiene la sesion si el backend no responde', () => {
    crear(3);
    http.expectOne(`${URL_USUARIOS}/usuarios/3`).error(SIN_CONEXION);
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

// Pruebas de la configuracion y las rutas de la app
describe('Configuracion de la app', () => {
  it('registra HttpClient, router y el idioma es-CL', () => {
    expect(appConfig.providers.length).toBeGreaterThan(3);
    TestBed.configureTestingModule({ providers: appConfig.providers });
    expect(TestBed.inject(LOCALE_ID)).toBe('es-CL');
  });

  it('las rutas protegidas tienen guard y existe la ruta comodin', () => {
    const conGuard = routes.filter((r) => r.canActivate?.length).map((r) => r.path);
    expect(conGuard).toContain('moderacion');
    expect(conGuard).toContain('admin/usuarios');
    expect(routes.find((r) => r.path === 'moderacion')?.data?.['roles']).toEqual(['ADMIN', 'MODERADOR']);
    expect(routes[routes.length - 1].path).toBe('**');
  });
});
