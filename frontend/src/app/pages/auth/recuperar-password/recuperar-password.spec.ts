import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { URL_USUARIOS, USUARIOS_API, iniciarSesionComo } from '../../../../testing/datos-prueba';
import { responderUsuarios } from '../../../../testing/respuestas-api';
import { RecuperarPassword } from './recuperar-password';

// Pruebas de recuperar contrasena: Codigo simulado y PUT a ms-usuarios
describe('RecuperarPassword', () => {
  let fixture: ComponentFixture<RecuperarPassword>;
  let component: RecuperarPassword;
  let http: HttpTestingController;
  let router: Router;
  let elemento: HTMLElement;

  beforeEach(async () => {
    iniciarSesionComo(null);
    await TestBed.configureTestingModule({
      imports: [RecuperarPassword],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(RecuperarPassword);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  async function pedirCodigo(email = 'juan.perez@foroduoc.cl'): Promise<string> {
    component.formCorreo.setValue({ email });
    component.enviarCodigo();
    responderUsuarios(http);
    await fixture.whenStable();
    return elemento.querySelector('.badge.text-bg-primary')?.textContent?.trim() ?? '';
  }

  it('no pide el codigo si el correo es invalido', () => {
    component.formCorreo.setValue({ email: 'correo-malo' });
    component.enviarCodigo();
    expect(component.formCorreo.controls.email.touched).toBeTrue();
    http.expectNone(`${URL_USUARIOS}/usuarios`);
  });

  it('muestra el codigo simulado y pasa al paso 2', async () => {
    const codigo = await pedirCodigo();
    expect(codigo).toMatch(/^\d{6}$/);
    expect(elemento.textContent).toContain('Paso 2 de 2');
    expect(elemento.textContent).toContain('juan.perez@foroduoc.cl');
  });

  it('avisa si el correo no existe', async () => {
    await pedirCodigo('nadie@foroduoc.cl');
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No existe una cuenta asociada');
    expect(elemento.textContent).toContain('Paso 1 de 2');
  });

  it('avisa si la cuenta esta desactivada', async () => {
    await pedirCodigo('valentina.soto@foroduoc.cl');
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('Cuenta desactivada');
  });

  it('no envia la nueva contrasena si el formulario es invalido', async () => {
    await pedirCodigo();
    component.cambiarPassword();
    expect(component.formPassword.controls.codigo.touched).toBeTrue();
    http.expectNone(`${URL_USUARIOS}/auth/login`);
  });

  it('marca cuando las contrasenas no coinciden', async () => {
    await pedirCodigo();
    component.formPassword.patchValue({ password: 'Nueva#2026', confirmar: 'Otra#2026' });
    component.formPassword.controls.confirmar.markAsTouched();
    expect(component.noCoinciden).toBeTrue();
  });

  it('rechaza un codigo incorrecto', async () => {
    const codigo = await pedirCodigo();
    const otro = codigo === '111111' ? '222222' : '111111';
    component.formPassword.setValue({ codigo: otro, password: 'Nueva#2026', confirmar: 'Nueva#2026' });
    component.cambiarPassword();
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('El código ingresado no es válido');
  });

  it('rechaza una contrasena igual a la anterior', async () => {
    const codigo = await pedirCodigo();
    component.formPassword.setValue({ codigo, password: 'Usuario2026!', confirmar: 'Usuario2026!' });
    component.cambiarPassword();
    http.expectOne(`${URL_USUARIOS}/auth/login`).flush({ idUsuario: 3 });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('debe ser distinta a la anterior');
  });

  it('guarda la nueva contrasena y vuelve al login', async () => {
    const codigo = await pedirCodigo();
    component.formPassword.setValue({ codigo, password: 'Nueva#2026', confirmar: 'Nueva#2026' });
    component.cambiarPassword();
    http.expectOne(`${URL_USUARIOS}/auth/login`).flush({ mensaje: 'Usuario o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
    const put = http.expectOne(`${URL_USUARIOS}/usuarios/3`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body.password).toBe('Nueva#2026');
    put.flush(USUARIOS_API[2]);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { recuperado: 1 } });
  });

  it('vuelve al paso 1 para cambiar el correo', async () => {
    await pedirCodigo();
    elemento.querySelector<HTMLButtonElement>('button.btn-outline-secondary')!.click();
    await fixture.whenStable();
    expect(elemento.textContent).toContain('Paso 1 de 2');
    expect(elemento.querySelector('.alert-info')).toBeNull();
  });
});
