import { FormControl } from '@angular/forms';
import { UsuarioService } from '../services/usuario.service';
import {
  PATRON_EMAIL,
  PATRON_NOMBRE_COMPLETO,
  PATRON_NOMBRE_USUARIO,
  emailDisponible,
  nombreUsuarioDisponible,
} from './usuario.validators';

// Pruebas de los validadores de datos de usuario
describe('Validadores de usuario', () => {
  let usuarios: jasmine.SpyObj<UsuarioService>;

  beforeEach(() => {
    usuarios = jasmine.createSpyObj<UsuarioService>('UsuarioService', ['existeNombreUsuario', 'existeEmail']);
  });

  it('los patrones aceptan y rechazan los formatos esperados', () => {
    expect(PATRON_NOMBRE_USUARIO.test('juanito_dev')).toBeTrue();
    expect(PATRON_NOMBRE_USUARIO.test('ab')).toBeFalse();
    expect(PATRON_NOMBRE_COMPLETO.test('María José Núñez')).toBeTrue();
    expect(PATRON_NOMBRE_COMPLETO.test('Juan123')).toBeFalse();
    expect(PATRON_EMAIL.test('nombre@duocuc.cl')).toBeTrue();
    expect(PATRON_EMAIL.test('nombre@duocuc')).toBeFalse();
  });

  it('nombreUsuarioDisponible marca error si el nombre ya existe', () => {
    usuarios.existeNombreUsuario.and.returnValue(true);
    expect(nombreUsuarioDisponible(usuarios)(new FormControl('admin'))).toEqual({ nombreUsuarioTomado: true });
    expect(usuarios.existeNombreUsuario).toHaveBeenCalledWith('admin', undefined);
  });

  it('nombreUsuarioDisponible pasa si el nombre esta libre o vacio', () => {
    usuarios.existeNombreUsuario.and.returnValue(false);
    expect(nombreUsuarioDisponible(usuarios, () => 3)(new FormControl('nuevo'))).toBeNull();
    expect(usuarios.existeNombreUsuario).toHaveBeenCalledWith('nuevo', 3);
    expect(nombreUsuarioDisponible(usuarios)(new FormControl(''))).toBeNull();
    expect(nombreUsuarioDisponible(usuarios)(new FormControl(null))).toBeNull();
  });

  it('emailDisponible marca error si el correo ya existe', () => {
    usuarios.existeEmail.and.returnValue(true);
    expect(emailDisponible(usuarios, () => 1)(new FormControl('admin@foroduoc.cl'))).toEqual({ emailTomado: true });
    expect(usuarios.existeEmail).toHaveBeenCalledWith('admin@foroduoc.cl', 1);
  });

  it('emailDisponible pasa si el correo esta libre o vacio', () => {
    usuarios.existeEmail.and.returnValue(false);
    expect(emailDisponible(usuarios)(new FormControl('libre@duocuc.cl'))).toBeNull();
    expect(emailDisponible(usuarios)(new FormControl(''))).toBeNull();
    expect(emailDisponible(usuarios)(new FormControl(null))).toBeNull();
  });
});
