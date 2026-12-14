import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ROLES_API, URL_USUARIOS, USUARIOS_API, iniciarSesionComo, usuarioSesion } from '../../../../testing/datos-prueba';
import { SIN_CONEXION, responderRoles, responderUsuarios } from '../../../../testing/respuestas-api';
import { UsuarioService } from '../../../services/usuario.service';
import { UsuariosAdmin } from './usuarios';

// Pruebas de la administracion de usuarios (solo ADMIN) contra ms-usuarios
describe('UsuariosAdmin', () => {
  let fixture: ComponentFixture<UsuariosAdmin>;
  let component: UsuariosAdmin;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  beforeEach(async () => {
    iniciarSesionComo(1);
    await TestBed.configureTestingModule({
      imports: [UsuariosAdmin],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UsuariosAdmin);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  async function cargar(): Promise<void> {
    responderUsuarios(http);
    responderRoles(http);
    await fixture.whenStable();
  }

  function usuario(id: number) {
    return TestBed.inject(UsuarioService).buscarPorId(id)!;
  }

  it('carga usuarios y roles desde la API', async () => {
    await cargar();
    expect(component.lista().length).toBe(4);
    expect(component.resumen()).toEqual([
      { rol: 'ADMIN', total: 1 },
      { rol: 'MODERADOR', total: 1 },
      { rol: 'USUARIO', total: 2 },
    ]);
    expect(elemento.querySelectorAll('tbody tr').length).toBe(4);
  });

  it('muestra un error si ms-usuarios no responde', async () => {
    http.expectOne(`${URL_USUARIOS}/usuarios`).error(SIN_CONEXION);
    expect(http.expectOne(`${URL_USUARIOS}/roles`).cancelled).toBeTrue();
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
    elemento.querySelector<HTMLButtonElement>('.alert-danger .btn-close')!.click();
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')).toBeNull();
  });

  it('filtra por texto y por rol', async () => {
    await cargar();
    component.buscar('CAMILA');
    expect(component.lista().map((u) => u.nombreUsuario)).toEqual(['mod_camila']);
    component.buscar('foroduoc.cl');
    component.filtrarRol('3');
    expect(component.lista().map((u) => u.nombreUsuario)).toEqual(['juanito_dev', 'vale_gamer']);
    component.buscar('Valentina');
    expect(component.lista().length).toBe(1);
    component.buscar('');
    component.filtrarRol('');
    expect(component.lista().length).toBe(4);
    component.buscar('no-existe');
    await fixture.whenStable();
    expect(elemento.textContent).toContain('No hay usuarios que coincidan.');
  });

  it('reconoce al admin logueado', async () => {
    await cargar();
    expect(component.esYo(usuarioSesion(1))).toBeTrue();
    expect(component.esYo(usuarioSesion(2))).toBeFalse();
  });

  it('no se cambia el rol a si mismo ni repite el mismo rol', async () => {
    await cargar();
    component.cambiarRol(usuario(1), '3');
    component.cambiarRol(usuario(3), '3');
    http.expectNone(`${URL_USUARIOS}/usuarios/1`);
    http.expectNone(`${URL_USUARIOS}/usuarios/3`);
    expect(usuario(3).idRol).toBe(3);
  });

  it('cambia el rol con PUT', async () => {
    await cargar();
    component.cambiarRol(usuario(3), '2');
    const put = http.expectOne(`${URL_USUARIOS}/usuarios/3`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body.idRol).toBe(2);
    put.flush({ ...USUARIOS_API[2], rol: ROLES_API[1] });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-success')?.textContent).toContain('juanito_dev ahora es Moderador');
    expect(usuario(3).rol).toBe('MODERADOR');
  });

  it('muestra el error si falla el cambio de rol', async () => {
    await cargar();
    component.cambiarRol(usuario(3), '1');
    http.expectOne(`${URL_USUARIOS}/usuarios/3`).flush({ mensaje: 'No existe el rol' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No existe el rol');
  });

  it('desactiva y activa cuentas', async () => {
    await cargar();
    component.cambiarEstado(usuario(3));
    const desactivar = http.expectOne(`${URL_USUARIOS}/usuarios/3`);
    expect(desactivar.request.body.activo).toBeFalse();
    desactivar.flush({ ...USUARIOS_API[2], activo: false });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-success')?.textContent).toContain('Usuario desactivado');

    component.cambiarEstado(usuario(4));
    const activar = http.expectOne(`${URL_USUARIOS}/usuarios/4`);
    expect(activar.request.body.activo).toBeTrue();
    activar.flush({ ...USUARIOS_API[3], activo: true });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-success')?.textContent).toContain('Usuario activado');
    elemento.querySelector<HTMLButtonElement>('.alert-success .btn-close')!.click();
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-success')).toBeNull();
  });

  it('no se desactiva a si mismo y muestra errores al cambiar estado', async () => {
    await cargar();
    component.cambiarEstado(usuario(1));
    http.expectNone(`${URL_USUARIOS}/usuarios/1`);
    component.cambiarEstado(usuario(2));
    http.expectOne(`${URL_USUARIOS}/usuarios/2`).error(SIN_CONEXION);
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')).not.toBeNull();
  });

  it('elimina un usuario solo si se confirma', async () => {
    await cargar();
    const confirmar = spyOn(window, 'confirm').and.returnValue(false);
    component.eliminar(usuario(1));
    component.eliminar(usuario(4));
    expect(confirmar).toHaveBeenCalledTimes(1);
    http.expectNone(`${URL_USUARIOS}/usuarios/4`);

    confirmar.and.returnValue(true);
    component.eliminar(usuario(4));
    const borrar = http.expectOne(`${URL_USUARIOS}/usuarios/4`);
    expect(borrar.request.method).toBe('DELETE');
    borrar.flush(null);
    await fixture.whenStable();
    expect(component.lista().length).toBe(3);
    expect(elemento.querySelector('.alert-success')?.textContent).toContain('vale_gamer fue eliminada');
  });

  it('muestra el error si no se puede eliminar', async () => {
    await cargar();
    spyOn(window, 'confirm').and.returnValue(true);
    component.eliminar(usuario(2));
    http.expectOne(`${URL_USUARIOS}/usuarios/2`).flush({ mensaje: 'Error interno' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('Error interno');
  });
});
