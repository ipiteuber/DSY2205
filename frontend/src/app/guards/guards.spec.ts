import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { URL_FORO, iniciarSesionComo } from '../../testing/datos-prueba';
import { SIN_CONEXION, responderForo } from '../../testing/respuestas-api';
import { authGuard } from './auth.guard';
import { autorTemaGuard } from './autor-tema.guard';
import { invitadoGuard } from './invitado.guard';
import { rolGuard } from './rol.guard';

// Pruebas de los guards que protegen las rutas segun la sesion y el rol
describe('Guards de rutas', () => {
  const estado = { url: '/perfil' } as RouterStateSnapshot;

  function preparar(idUsuario: number | null): void {
    iniciarSesionComo(idUsuario);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  }

  function ruta(datos: Record<string, unknown> = {}, id?: string): ActivatedRouteSnapshot {
    return { data: datos, paramMap: convertToParamMap(id ? { id } : {}) } as unknown as ActivatedRouteSnapshot;
  }

  const textoUrl = (resultado: unknown) => TestBed.inject(Router).serializeUrl(resultado as UrlTree);

  afterEach(() => iniciarSesionComo(null));

  describe('authGuard', () => {
    it('deja pasar si hay sesion', () => {
      preparar(3);
      expect(TestBed.runInInjectionContext(() => authGuard(ruta(), estado))).toBeTrue();
    });

    it('manda al login guardando la ruta de vuelta', () => {
      preparar(null);
      const resultado = TestBed.runInInjectionContext(() => authGuard(ruta(), estado));
      expect(textoUrl(resultado)).toBe('/login?volver=%2Fperfil');
    });
  });

  describe('invitadoGuard', () => {
    it('deja pasar si no hay sesion', () => {
      preparar(null);
      expect(TestBed.runInInjectionContext(() => invitadoGuard(ruta(), estado))).toBeTrue();
    });

    it('manda al inicio si ya hay sesion', () => {
      preparar(1);
      const resultado = TestBed.runInInjectionContext(() => invitadoGuard(ruta(), estado));
      expect(textoUrl(resultado)).toBe('/inicio');
    });
  });

  describe('rolGuard', () => {
    it('deja pasar si el rol esta permitido', () => {
      preparar(2);
      const resultado = TestBed.runInInjectionContext(() => rolGuard(ruta({ roles: ['ADMIN', 'MODERADOR'] }), estado));
      expect(resultado).toBeTrue();
    });

    it('manda a acceso denegado si el rol no esta permitido', () => {
      preparar(3);
      const resultado = TestBed.runInInjectionContext(() => rolGuard(ruta({ roles: ['ADMIN'] }), estado));
      expect(textoUrl(resultado)).toBe('/acceso-denegado');
    });

    it('niega el acceso si la ruta no define roles', () => {
      preparar(1);
      const resultado = TestBed.runInInjectionContext(() => rolGuard(ruta(), estado));
      expect(textoUrl(resultado)).toBe('/acceso-denegado');
    });
  });

  describe('autorTemaGuard', () => {
    async function ejecutar(idTema: string, responder: (http: HttpTestingController) => void): Promise<unknown> {
      const resultado$ = TestBed.runInInjectionContext(() => autorTemaGuard(ruta({}, idTema), estado)) as Observable<unknown>;
      const promesa = firstValueFrom(resultado$);
      responder(TestBed.inject(HttpTestingController));
      return promesa;
    }

    it('deja editar al autor del tema', async () => {
      preparar(3);
      expect(await ejecutar('1', responderForo)).toBeTrue();
    });

    it('no deja editar a otro usuario', async () => {
      preparar(1);
      expect(textoUrl(await ejecutar('1', responderForo))).toBe('/acceso-denegado');
    });

    it('manda a no encontrado si el tema no existe', async () => {
      preparar(3);
      expect(textoUrl(await ejecutar('99', responderForo))).toBe('/no-encontrado');
    });

    it('manda a no encontrado si ms-foro no responde', async () => {
      preparar(3);
      const resultado = await ejecutar('1', (http) => {
        http.expectOne(`${URL_FORO}/categorias`).error(SIN_CONEXION);
      });
      expect(textoUrl(resultado)).toBe('/no-encontrado');
    });
  });
});
