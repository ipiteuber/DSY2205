import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { URL_USUARIOS, USUARIOS_API, iniciarSesionComo } from '../../../testing/datos-prueba';
import { SIN_CONEXION, responderForo, responderUsuarios } from '../../../testing/respuestas-api';
import { AuthService } from '../../services/auth.service';
import { Perfil } from './perfil';

// Pruebas de la modificacion de perfil con ms-usuarios
describe('Perfil', () => {
  let fixture: ComponentFixture<Perfil>;
  let component: Perfil;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  async function crear(idUsuario: number | null, cargar = true): Promise<void> {
    iniciarSesionComo(idUsuario);
    await TestBed.configureTestingModule({
      imports: [Perfil],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Perfil);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    if (cargar) {
      responderUsuarios(http);
      responderForo(http);
      await fixture.whenStable();
    }
  }

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  describe('con sesion de juanito_dev', () => {
    beforeEach(async () => crear(3));

    it('carga los datos del usuario y sus totales', () => {
      expect(component.formDatos.getRawValue()).toEqual({ nombreCompleto: 'Juan Pérez', email: 'juan.perez@foroduoc.cl' });
      expect(component.totalTemas()).toBe(1);
      expect(component.totalComentarios()).toBe(1);
      expect(elemento.textContent).toContain('@juanito_dev');
    });

    it('no guarda datos invalidos', () => {
      component.formDatos.controls.nombreCompleto.setValue('');
      component.guardarDatos();
      expect(component.formDatos.controls.email.touched).toBeTrue();
      http.expectNone(`${URL_USUARIOS}/usuarios/3`);
    });

    it('valida que el correo no sea de otro usuario', () => {
      component.formDatos.controls.email.setValue('admin@foroduoc.cl');
      expect(component.formDatos.controls.email.hasError('emailTomado')).toBeTrue();
      component.formDatos.controls.email.setValue('juan.perez@foroduoc.cl');
      expect(component.formDatos.controls.email.valid).toBeTrue();
    });

    it('guarda los datos con PUT y actualiza la sesion', async () => {
      component.formDatos.setValue({ nombreCompleto: 'Juan Pablo Pérez', email: 'JUAN.PEREZ@foroduoc.cl' });
      component.formDatos.markAsDirty();
      component.guardarDatos();
      const put = http.expectOne(`${URL_USUARIOS}/usuarios/3`);
      expect(put.request.method).toBe('PUT');
      expect(put.request.body).toEqual({
        nombreUsuario: 'juanito_dev',
        email: 'juan.perez@foroduoc.cl',
        password: null,
        nombreCompleto: 'Juan Pablo Pérez',
        idRol: 3,
        activo: true,
      });
      put.flush({ ...USUARIOS_API[2], nombreCompleto: 'Juan Pablo Pérez' });
      await fixture.whenStable();
      expect(TestBed.inject(AuthService).usuarioActual()?.nombreCompleto).toBe('Juan Pablo Pérez');
      expect(elemento.querySelector('.alert-success')?.textContent).toContain('Perfil actualizado');
      expect(component.formDatos.pristine).toBeTrue();
    });

    it('muestra el error si falla el guardado de datos', async () => {
      component.guardarDatos();
      http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush({ mensaje: 'El email ya está registrado' }, { status: 409, statusText: 'Conflict' });
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-danger')?.textContent).toContain('El email ya está registrado');
    });

    it('no cambia la contrasena si el formulario es invalido', () => {
      component.cambiarPassword();
      expect(component.formPassword.controls.actual.touched).toBeTrue();
      http.expectNone(`${URL_USUARIOS}/auth/login`);
    });

    it('detecta contrasenas repetidas y que no coinciden', () => {
      component.formPassword.setValue({ actual: 'Clave#2026', nueva: 'Clave#2026', confirmar: 'Otra#2026' });
      expect(component.repetida).toBeFalse();
      expect(component.noCoinciden).toBeFalse();
      component.formPassword.markAllAsTouched();
      expect(component.repetida).toBeTrue();
      expect(component.noCoinciden).toBeTrue();
    });

    it('marca la contrasena actual cuando el login responde 401', async () => {
      component.formPassword.setValue({ actual: 'Incorrecta#1', nueva: 'Nueva#2026', confirmar: 'Nueva#2026' });
      component.cambiarPassword();
      const login = http.expectOne(`${URL_USUARIOS}/auth/login`);
      expect(login.request.body).toEqual({ usuario: 'juanito_dev', password: 'Incorrecta#1' });
      login.flush({ mensaje: 'Usuario o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
      await fixture.whenStable();
      expect(component.formPassword.controls.actual.hasError('passwordIncorrecta')).toBeTrue();
      expect(elemento.textContent).toContain('La contraseña actual no es correcta.');
    });

    it('cambia la contrasena cuando la actual es correcta', async () => {
      component.formPassword.setValue({ actual: 'Usuario2026', nueva: 'Nueva#2026', confirmar: 'Nueva#2026' });
      component.cambiarPassword();
      http.expectOne(`${URL_USUARIOS}/auth/login`).flush({ idUsuario: 3 });
      const put = http.expectOne(`${URL_USUARIOS}/usuarios/3`);
      expect(put.request.body.password).toBe('Nueva#2026');
      put.flush(USUARIOS_API[2]);
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-success')?.textContent).toContain('Contraseña actualizada');
      expect(component.formPassword.controls.actual.value).toBe('');
    });

    it('muestra el error si el servidor falla al cambiar la contrasena', async () => {
      component.formPassword.setValue({ actual: 'Usuario2026', nueva: 'Nueva#2026', confirmar: 'Nueva#2026' });
      component.cambiarPassword();
      http.expectOne(`${URL_USUARIOS}/auth/login`).error(SIN_CONEXION);
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
    });

    it('cierra los mensajes de exito', async () => {
      component.guardarDatos();
      http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush(USUARIOS_API[2]);
      await fixture.whenStable();
      elemento.querySelector<HTMLButtonElement>('.alert-success .btn-close')!.click();
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-success')).toBeNull();
    });
  });

  it('muestra un error si no puede cargar los datos', async () => {
    await crear(3, false);
    http.expectOne(`${URL_USUARIOS}/usuarios`).error(SIN_CONEXION);
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
    expect(http.match(() => true).every((r) => r.cancelled)).toBeTrue();
  });

  it('sin sesion no muestra el perfil ni envia cambios', async () => {
    await crear(null);
    expect(component.totalTemas()).toBe(0);
    expect(component.totalComentarios()).toBe(0);
    component.guardarDatos();
    component.cambiarPassword();
    http.expectNone(`${URL_USUARIOS}/auth/login`);
    expect(elemento.querySelector('form')).toBeNull();
  });
});
