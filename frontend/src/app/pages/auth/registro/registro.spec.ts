import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { URL_USUARIOS, iniciarSesionComo } from '../../../../testing/datos-prueba';
import { SIN_CONEXION, responderRoles, responderUsuarios } from '../../../../testing/respuestas-api';
import { Registro } from './registro';

// Pruebas del registro de usuarios con POST a ms-usuarios
describe('Registro', () => {
  let fixture: ComponentFixture<Registro>;
  let component: Registro;
  let http: HttpTestingController;
  let router: Router;
  let elemento: HTMLElement;

  const datosValidos = {
    nombreCompleto: 'Pía Martínez',
    nombreUsuario: 'pia_dev',
    email: 'pia@duocuc.cl',
    password: 'Clave#2026',
    confirmar: 'Clave#2026',
    aceptaNormas: true,
  };

  beforeEach(async () => {
    iniciarSesionComo(null);
    await TestBed.configureTestingModule({
      imports: [Registro],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(Registro);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  it('carga los usuarios para validar duplicados', async () => {
    responderUsuarios(http);
    component.form.controls.nombreUsuario.setValue('ADMIN');
    component.form.controls.email.setValue('juan.perez@foroduoc.cl');
    expect(component.form.controls.nombreUsuario.hasError('nombreUsuarioTomado')).toBeTrue();
    expect(component.form.controls.email.hasError('emailTomado')).toBeTrue();
  });

  it('muestra un error si ms-usuarios no responde al cargar', async () => {
    http.expectOne(`${URL_USUARIOS}/usuarios`).error(SIN_CONEXION);
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
  });

  it('no envia el formulario si es invalido', () => {
    responderUsuarios(http);
    component.registrar();
    expect(component.form.controls.email.touched).toBeTrue();
    http.expectNone({ method: 'POST', url: `${URL_USUARIOS}/usuarios` });
  });

  it('marca cuando las contrasenas no coinciden', () => {
    responderUsuarios(http);
    component.form.patchValue({ password: 'Clave#2026', confirmar: 'Otra#2026' });
    expect(component.noCoinciden).toBeFalse();
    component.form.controls.confirmar.markAsTouched();
    expect(component.noCoinciden).toBeTrue();
  });

  it('registra el usuario con rol USUARIO y vuelve al login', () => {
    responderUsuarios(http);
    component.form.setValue(datosValidos);
    component.registrar();
    responderRoles(http);
    const peticion = http.expectOne({ method: 'POST', url: `${URL_USUARIOS}/usuarios` });
    expect(peticion.request.body).toEqual({
      nombreUsuario: 'pia_dev',
      email: 'pia@duocuc.cl',
      password: 'Clave#2026',
      nombreCompleto: 'Pía Martínez',
      idRol: 3,
      activo: true,
    });
    peticion.flush({ id: 9, nombreUsuario: 'pia_dev', email: 'pia@duocuc.cl', nombreCompleto: 'Pía Martínez', rol: { id: 3, nombre: 'USUARIO', descripcion: '' }, activo: true, fechaRegistro: '2026-12-01T10:00:00' });
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { registrado: 1 } });
  });

  it('muestra el conflicto que responde el backend', async () => {
    responderUsuarios(http);
    component.form.setValue(datosValidos);
    component.registrar();
    responderRoles(http);
    http
      .expectOne({ method: 'POST', url: `${URL_USUARIOS}/usuarios` })
      .flush({ mensaje: 'El nombre de usuario pia_dev ya está en uso' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('ya está en uso');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('cambia la visibilidad de las contrasenas', async () => {
    responderUsuarios(http);
    const boton = elemento.querySelector<HTMLButtonElement>('#password + button')!;
    boton.click();
    await fixture.whenStable();
    expect(elemento.querySelector<HTMLInputElement>('#confirmar')!.type).toBe('text');
  });
});
