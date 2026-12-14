import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ROLES_API, URL_USUARIOS, USUARIOS_API, usuarioSesion } from '../../testing/datos-prueba';
import { responderRoles, responderUsuarios } from '../../testing/respuestas-api';
import { UsuarioService } from './usuario.service';

// Pruebas del servicio que consume la API de ms-usuarios
describe('UsuarioService', () => {
  let servicio: UsuarioService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(UsuarioService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function cargarLista(): Promise<void> {
    const promesa = firstValueFrom(servicio.cargarUsuarios());
    responderUsuarios(http);
    await promesa;
  }

  it('carga los usuarios con GET y los convierte al modelo de la vista', async () => {
    await cargarLista();
    const lista = servicio.usuarios();
    expect(lista.length).toBe(4);
    expect(lista[0]).toEqual(usuarioSesion(1));
    expect(servicio.totalActivos()).toBe(3);
  });

  it('carga los roles con GET /roles', async () => {
    const promesa = firstValueFrom(servicio.cargarRoles());
    responderRoles(http);
    const roles = await promesa;
    expect(roles.map((r) => r.nombre)).toEqual(['ADMIN', 'MODERADOR', 'USUARIO']);
    expect(servicio.nombreRol(2)).toBe('MODERADOR');
    expect(servicio.nombreRol(99)).toBe('USUARIO');
  });

  it('obtiene un usuario por id y lo agrega o reemplaza en la lista', async () => {
    let promesa = firstValueFrom(servicio.obtener(2));
    http.expectOne(`${URL_USUARIOS}/usuarios/2`).flush(USUARIOS_API[1]);
    await promesa;
    expect(servicio.usuarios().length).toBe(1);

    promesa = firstValueFrom(servicio.obtener(2));
    http.expectOne(`${URL_USUARIOS}/usuarios/2`).flush({ ...USUARIOS_API[1], nombreCompleto: 'Camila R.' });
    await promesa;
    expect(servicio.usuarios().length).toBe(1);
    expect(servicio.buscarPorId(2)?.nombreCompleto).toBe('Camila R.');
  });

  it('registra un usuario nuevo con el rol USUARIO', async () => {
    const promesa = firstValueFrom(
      servicio.registrar({ nombreCompleto: ' Pia Flan ', nombreUsuario: 'pia_flan ', email: 'PIA@DuocUC.cl', password: 'Clave#2026' }),
    );
    responderRoles(http);
    const peticion = http.expectOne(`${URL_USUARIOS}/usuarios`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      nombreUsuario: 'pia_flan',
      email: 'pia@duocuc.cl',
      password: 'Clave#2026',
      nombreCompleto: 'Pia Flan',
      idRol: 3,
      activo: true,
    });
    peticion.flush({ ...USUARIOS_API[2], id: 10, nombreUsuario: 'pia_flan' });
    const nuevo = await promesa;
    expect(nuevo.idUsuario).toBe(10);
    expect(servicio.usuarios().some((u) => u.nombreUsuario === 'pia_flan')).toBeTrue();
  });

  it('no registra si el backend no tiene el rol USUARIO', async () => {
    const promesa = firstValueFrom(
      servicio.registrar({ nombreCompleto: 'Pia', nombreUsuario: 'pia_flan', email: 'pia@duocuc.cl', password: 'Clave#2026' }),
    );
    http.expectOne(`${URL_USUARIOS}/roles`).flush(ROLES_API.slice(0, 2));
    await expectAsync(promesa).toBeRejectedWithError('Error: No existe el rol USUARIO en el sistema.');
  });

  it('actualiza con PUT enviando el usuario completo', async () => {
    await cargarLista();
    const promesa = firstValueFrom(servicio.actualizar(usuarioSesion(3), { email: ' Juan@DUOC.cl ', idRol: 2 }));
    const peticion = http.expectOne(`${URL_USUARIOS}/usuarios/3`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({
      nombreUsuario: 'juanito_dev',
      email: 'juan@duoc.cl',
      password: null,
      nombreCompleto: 'Juan Pérez',
      idRol: 2,
      activo: true,
    });
    peticion.flush({ ...USUARIOS_API[2], email: 'juan@duoc.cl', rol: ROLES_API[1] });
    const actualizado = await promesa;
    expect(actualizado.rol).toBe('MODERADOR');
    expect(servicio.buscarPorId(3)?.email).toBe('juan@duoc.cl');
  });

  it('elimina con DELETE y lo saca de la lista', async () => {
    await cargarLista();
    const promesa = firstValueFrom(servicio.eliminar(4), { defaultValue: undefined });
    const peticion = http.expectOne(`${URL_USUARIOS}/usuarios/4`);
    expect(peticion.request.method).toBe('DELETE');
    peticion.flush(null);
    await promesa;
    expect(servicio.buscarPorId(4)).toBeUndefined();
    expect(servicio.nombreVisible(4)).toBe('Usuario eliminado');
  });

  it('busca por correo y revisa duplicados sin importar mayusculas', async () => {
    await cargarLista();
    expect(servicio.buscarPorEmail(' ADMIN@foroduoc.cl ')?.idUsuario).toBe(1);
    expect(servicio.buscarPorEmail('nadie@duoc.cl')).toBeUndefined();
    expect(servicio.existeNombreUsuario('ADMIN')).toBeTrue();
    expect(servicio.existeNombreUsuario('admin', 1)).toBeFalse();
    expect(servicio.existeNombreUsuario('libre')).toBeFalse();
    expect(servicio.existeEmail('camila.rojas@foroduoc.cl')).toBeTrue();
    expect(servicio.existeEmail('camila.rojas@foroduoc.cl', 2)).toBeFalse();
    expect(servicio.nombreVisible(3)).toBe('juanito_dev');
  });
});
