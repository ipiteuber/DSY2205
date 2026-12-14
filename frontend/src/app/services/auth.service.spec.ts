import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { URL_USUARIOS, USUARIOS_API, iniciarSesionComo, usuarioSesion } from '../../testing/datos-prueba';
import { SIN_CONEXION, responderUsuarios } from '../../testing/respuestas-api';
import { AuthService } from './auth.service';
import { UsuarioService } from './usuario.service';

// Pruebas del servicio de autenticacion contra ms-usuarios
describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  const URL_LOGIN = `${URL_USUARIOS}/auth/login`;

  function crear(idSesion: number | null): void {
    iniciarSesionComo(idSesion);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  }

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  it('parte sin sesion', () => {
    crear(null);
    expect(auth.usuarioActual()).toBeNull();
    expect(auth.estaLogueado()).toBeFalse();
    expect(auth.rolActual()).toBeNull();
    expect(auth.tieneRol(['ADMIN'])).toBeFalse();
  });

  it('recupera la sesion guardada en localStorage', () => {
    crear(2);
    expect(auth.usuarioActual()?.nombreUsuario).toBe('mod_camila');
    expect(auth.usuarioActual()?.fechaRegistro instanceof Date).toBeTrue();
    expect(auth.puedeModerar()).toBeTrue();
    expect(auth.esAdmin()).toBeFalse();
    expect(auth.tieneRol(['ADMIN', 'MODERADOR'])).toBeTrue();
  });

  it('ignora una sesion guardada corrupta', () => {
    localStorage.setItem('foroduoc.sesion', '{no es json');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    expect(auth.usuarioActual()).toBeNull();
  });

  it('hace login con POST y luego trae el usuario completo', async () => {
    crear(null);
    const promesa = firstValueFrom(auth.login(' admin ', 'Admin2026'));
    const login = http.expectOne(URL_LOGIN);
    expect(login.request.body).toEqual({ usuario: 'admin', password: 'Admin2026' });
    login.flush({ idUsuario: 1, nombreUsuario: 'admin', nombreCompleto: 'Administrador', rol: 'ADMIN', mensaje: 'ok' });
    http.expectOne(`${URL_USUARIOS}/usuarios/1`).flush(USUARIOS_API[0]);
    const usuario = await promesa;
    expect(usuario.idUsuario).toBe(1);
    expect(auth.esAdmin()).toBeTrue();
    expect(JSON.parse(localStorage.getItem('foroduoc.sesion')!).nombreUsuario).toBe('admin');
  });

  it('propaga el error 401 del login', async () => {
    crear(null);
    const promesa = firstValueFrom(auth.login('admin', 'mala'));
    http.expectOne(URL_LOGIN).flush({ mensaje: 'Usuario o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
    await expectAsync(promesa).toBeRejected();
    expect(auth.estaLogueado()).toBeFalse();
  });

  it('si el navegador bloquea el storage la sesion queda solo en memoria', () => {
    crear(null);
    spyOn(localStorage, 'setItem').and.throwError('bloqueado');
    auth.actualizarSesion(usuarioSesion(1));
    expect(auth.estaLogueado()).toBeFalse();
    const promesa = firstValueFrom(auth.login('admin', 'Admin2026'));
    http.expectOne(URL_LOGIN).flush({ idUsuario: 1 });
    http.expectOne(`${URL_USUARIOS}/usuarios/1`).flush(USUARIOS_API[0]);
    return promesa.then(() => expect(auth.usuarioActual()?.idUsuario).toBe(1));
  });

  it('cierra la sesion y limpia el localStorage', () => {
    crear(1);
    auth.logout();
    expect(auth.usuarioActual()).toBeNull();
    expect(localStorage.getItem('foroduoc.sesion')).toBeNull();
  });

  describe('refrescarSesion', () => {
    it('no llama a la API si no hay sesion', async () => {
      crear(null);
      expect(await firstValueFrom(auth.refrescarSesion())).toBeNull();
    });

    it('actualiza los datos del usuario logueado', async () => {
      crear(3);
      const promesa = firstValueFrom(auth.refrescarSesion());
      http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush({ ...USUARIOS_API[2], nombreCompleto: 'Juan Pablo Pérez' });
      expect((await promesa)?.nombreCompleto).toBe('Juan Pablo Pérez');
      expect(auth.usuarioActual()?.nombreCompleto).toBe('Juan Pablo Pérez');
    });

    it('cierra la sesion si el usuario fue desactivado', async () => {
      crear(3);
      const promesa = firstValueFrom(auth.refrescarSesion());
      http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush({ ...USUARIOS_API[2], activo: false });
      expect(await promesa).toBeNull();
      expect(auth.estaLogueado()).toBeFalse();
    });

    it('cierra la sesion si el usuario fue eliminado (404)', async () => {
      crear(3);
      const promesa = firstValueFrom(auth.refrescarSesion());
      http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush({ mensaje: 'No existe' }, { status: 404, statusText: 'Not Found' });
      expect(await promesa).toBeNull();
      expect(auth.estaLogueado()).toBeFalse();
    });

    it('mantiene la sesion si el backend no responde', async () => {
      crear(3);
      const promesa = firstValueFrom(auth.refrescarSesion());
      http.expectOne(`${URL_USUARIOS}/usuarios/3`).error(SIN_CONEXION);
      await expectAsync(promesa).toBeRejected();
      expect(auth.estaLogueado()).toBeTrue();
    });
  });

  it('actualizarSesion solo cambia la sesion del mismo usuario', () => {
    crear(3);
    auth.actualizarSesion({ ...usuarioSesion(1), nombreCompleto: 'Otro' });
    expect(auth.usuarioActual()?.idUsuario).toBe(3);
    auth.actualizarSesion({ ...usuarioSesion(3), nombreCompleto: 'Juan Nuevo' });
    expect(auth.usuarioActual()?.nombreCompleto).toBe('Juan Nuevo');
  });

  describe('verificarPassword', () => {
    it('devuelve false sin sesion', async () => {
      crear(null);
      expect(await firstValueFrom(auth.verificarPassword('x'))).toBeFalse();
    });

    it('devuelve true si el login responde 200', async () => {
      crear(3);
      const promesa = firstValueFrom(auth.verificarPassword('Usuario2026'));
      const peticion = http.expectOne(URL_LOGIN);
      expect(peticion.request.body).toEqual({ usuario: 'juanito_dev', password: 'Usuario2026' });
      peticion.flush({});
      expect(await promesa).toBeTrue();
    });

    it('devuelve false si el login responde 401', async () => {
      crear(3);
      const promesa = firstValueFrom(auth.verificarPassword('mala'));
      http.expectOne(URL_LOGIN).flush({}, { status: 401, statusText: 'Unauthorized' });
      expect(await promesa).toBeFalse();
    });

    it('propaga otros errores', async () => {
      crear(3);
      const promesa = firstValueFrom(auth.verificarPassword('x'));
      http.expectOne(URL_LOGIN).flush({}, { status: 500, statusText: 'Error' });
      await expectAsync(promesa).toBeRejected();
    });
  });

  describe('recuperar contrasena', () => {
    async function pedirCodigo(email: string): Promise<string> {
      const promesa = firstValueFrom(auth.solicitarCodigo(email));
      responderUsuarios(http);
      return promesa;
    }

    it('genera un codigo de 6 digitos para un correo registrado', async () => {
      crear(null);
      expect(await pedirCodigo('juan.perez@foroduoc.cl')).toMatch(/^\d{6}$/);
    });

    it('avisa si el correo no existe o la cuenta esta desactivada', async () => {
      crear(null);
      await expectAsync(pedirCodigo('nadie@duoc.cl')).toBeRejectedWithError('Error: No existe una cuenta asociada a ese correo.');
      await expectAsync(pedirCodigo('valentina.soto@foroduoc.cl')).toBeRejectedWithError(/Cuenta desactivada/);
    });

    it('rechaza un codigo incorrecto sin llamar a la API', async () => {
      crear(null);
      await pedirCodigo('juan.perez@foroduoc.cl');
      await expectAsync(firstValueFrom(auth.restablecerPassword('juan.perez@foroduoc.cl', '000000x', 'Nueva#2026')))
        .toBeRejectedWithError('Error: El código ingresado no es válido.');
      await expectAsync(firstValueFrom(auth.restablecerPassword('otro@duoc.cl', '123456', 'Nueva#2026')))
        .toBeRejectedWithError('Error: El código ingresado no es válido.');
    });

    it('no deja usar la misma contrasena anterior', async () => {
      crear(null);
      const codigo = await pedirCodigo('juan.perez@foroduoc.cl');
      const promesa = firstValueFrom(auth.restablecerPassword('juan.perez@foroduoc.cl', codigo, 'Usuario2026'));
      http.expectOne(URL_LOGIN).flush({});
      await expectAsync(promesa).toBeRejectedWithError('Error: La nueva contraseña debe ser distinta a la anterior.');
    });

    it('guarda la nueva contrasena con PUT y el codigo deja de servir', async () => {
      crear(null);
      const codigo = await pedirCodigo('juan.perez@foroduoc.cl');
      const promesa = firstValueFrom(auth.restablecerPassword('juan.perez@foroduoc.cl', ` ${codigo} `, 'Nueva#2026'), { defaultValue: undefined });
      http.expectOne(URL_LOGIN).flush({}, { status: 401, statusText: 'Unauthorized' });
      const put = http.expectOne(`${URL_USUARIOS}/usuarios/3`);
      expect(put.request.method).toBe('PUT');
      expect(put.request.body.password).toBe('Nueva#2026');
      put.flush(USUARIOS_API[2]);
      await promesa;
      await expectAsync(firstValueFrom(auth.restablecerPassword('juan.perez@foroduoc.cl', codigo, 'Otra#2026'))).toBeRejected();
      expect(TestBed.inject(UsuarioService).buscarPorId(3)).toBeDefined();
    });
  });
});
