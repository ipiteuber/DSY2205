import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { URL_USUARIOS, USUARIOS_API, iniciarSesionComo } from '../../../../testing/datos-prueba';
import { SIN_CONEXION } from '../../../../testing/respuestas-api';
import { AuthService } from '../../../services/auth.service';
import { Login } from './login';

// Pruebas de la pagina de inicio de sesion contra la API de ms-usuarios
describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let component: Login;
  let http: HttpTestingController;
  let router: Router;
  let elemento: HTMLElement;

  beforeEach(async () => {
    iniciarSesionComo(null);
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  function responderLogin(idUsuario: number): void {
    http.expectOne(`${URL_USUARIOS}/auth/login`).flush({ idUsuario, nombreUsuario: 'x', nombreCompleto: 'x', rol: 'USUARIO', mensaje: 'ok' });
    http.expectOne(`${URL_USUARIOS}/usuarios/${idUsuario}`).flush(USUARIOS_API.find((u) => u.id === idUsuario)!);
  }

  it('no llama a la API si el formulario esta vacio', () => {
    component.ingresar();
    expect(component.form.controls.credencial.touched).toBeTrue();
    http.expectNone(`${URL_USUARIOS}/auth/login`);
  });

  it('completa el formulario con una cuenta de prueba', async () => {
    const boton = elemento.querySelector<HTMLButtonElement>('.demo-card .list-group-item')!;
    boton.click();
    await fixture.whenStable();
    expect(component.form.getRawValue()).toEqual({ credencial: 'admin', password: 'Admin2026' });
  });

  it('inicia sesion y navega al inicio', async () => {
    component.usarCuenta('juanito_dev', 'Usuario2026');
    component.ingresar();
    const peticion = http.expectOne(`${URL_USUARIOS}/auth/login`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ usuario: 'juanito_dev', password: 'Usuario2026' });
    peticion.flush({ idUsuario: 3, nombreUsuario: 'juanito_dev', nombreCompleto: 'Juan Pérez', rol: 'USUARIO', mensaje: 'ok' });
    http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush(USUARIOS_API[2]);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
    expect(TestBed.inject(AuthService).usuarioActual()?.nombreUsuario).toBe('juanito_dev');
  });

  it('vuelve a la pagina que se pidio antes del login', async () => {
    fixture.componentRef.setInput('volver', '/perfil');
    component.usarCuenta('admin', 'Admin2026');
    component.ingresar();
    responderLogin(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/perfil');
  });

  it('ignora un destino que no es una ruta interna', () => {
    fixture.componentRef.setInput('volver', 'https://otro-sitio.cl');
    component.usarCuenta('admin', 'Admin2026');
    component.ingresar();
    responderLogin(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
  });

  it('muestra el error que devuelve el backend', async () => {
    component.usarCuenta('admin', 'Mala1234');
    component.ingresar();
    http
      .expectOne(`${URL_USUARIOS}/auth/login`)
      .flush({ mensaje: 'Usuario o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('Error: Usuario o contraseña incorrectos.');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('avisa cuando el microservicio no responde', async () => {
    component.usarCuenta('admin', 'Admin2026');
    component.ingresar();
    http.expectOne(`${URL_USUARIOS}/auth/login`).error(SIN_CONEXION);
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
  });

  it('muestra los avisos de cuenta creada y contrasena recuperada', async () => {
    fixture.componentRef.setInput('registrado', '1');
    fixture.componentRef.setInput('recuperado', '1');
    await fixture.whenStable();
    const avisos = elemento.querySelectorAll('.alert-success');
    expect(avisos.length).toBe(2);
    expect(avisos[0].textContent).toContain('Cuenta creada');
    expect(avisos[1].textContent).toContain('Contraseña actualizada');
  });

  it('muestra y oculta la contrasena', async () => {
    const input = elemento.querySelector<HTMLInputElement>('#password')!;
    expect(input.type).toBe('password');
    const boton = input.parentElement!.querySelector<HTMLButtonElement>('button')!;
    boton.click();
    await fixture.whenStable();
    expect(input.type).toBe('text');
    expect(boton.textContent).toContain('Ocultar');
  });
});
