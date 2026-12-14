import { FormControl, FormGroup } from '@angular/forms';
import {
  REGLAS_PASSWORD,
  passwordDistintaValidator,
  passwordSeguraValidator,
  passwordsCoincidenValidator,
} from './password.validators';

// Pruebas de las validaciones de contrasena
describe('Validadores de contrasena', () => {
  describe('passwordSeguraValidator', () => {
    it('acepta una contrasena que cumple todas las reglas', () => {
      expect(passwordSeguraValidator(new FormControl('Clave#2026'))).toBeNull();
    });

    it('no valida un campo vacio (de eso se encarga required)', () => {
      expect(passwordSeguraValidator(new FormControl(''))).toBeNull();
      expect(passwordSeguraValidator(new FormControl(null))).toBeNull();
    });

    it('marca cada regla que no se cumple', () => {
      const errores = passwordSeguraValidator(new FormControl('abc def'))!['passwordInsegura'];
      expect(errores).toEqual({ largoMinimo: true, mayuscula: true, numero: true, especial: true, sinEspacios: true });
    });

    it('rechaza contrasenas de mas de 20 caracteres', () => {
      const errores = passwordSeguraValidator(new FormControl('Clave#2026Clave#2026X'))!['passwordInsegura'];
      expect(errores).toEqual({ largoMaximo: true });
    });

    it('pide al menos una minuscula', () => {
      const errores = passwordSeguraValidator(new FormControl('CLAVE#2026'))!['passwordInsegura'];
      expect(errores).toEqual({ minuscula: true });
    });

    it('tiene 7 reglas y con texto vacio no se cumple ninguna', () => {
      expect(REGLAS_PASSWORD.length).toBe(7);
      expect(REGLAS_PASSWORD.filter((r) => r.cumple('')).length).toBe(0);
    });
  });

  describe('passwordsCoincidenValidator', () => {
    const crear = (password: string, confirmar: string) =>
      new FormGroup(
        { password: new FormControl(password), confirmar: new FormControl(confirmar) },
        { validators: passwordsCoincidenValidator('password', 'confirmar') },
      );

    it('no marca error mientras no se escriba la confirmacion', () => {
      expect(crear('Clave#2026', '').errors).toBeNull();
    });

    it('marca error si no coinciden', () => {
      expect(crear('Clave#2026', 'Otra#2026').errors).toEqual({ passwordsNoCoinciden: true });
    });

    it('pasa si son iguales', () => {
      expect(crear('Clave#2026', 'Clave#2026').errors).toBeNull();
    });

    it('no falla si el grupo no tiene los campos', () => {
      expect(passwordsCoincidenValidator('a', 'b')(new FormGroup({}))).toBeNull();
    });
  });

  describe('passwordDistintaValidator', () => {
    const crear = (actual: string, nueva: string) =>
      new FormGroup(
        { actual: new FormControl(actual), nueva: new FormControl(nueva) },
        { validators: passwordDistintaValidator('actual', 'nueva') },
      );

    it('marca error si la nueva es igual a la actual', () => {
      expect(crear('Clave#2026', 'Clave#2026').errors).toEqual({ passwordRepetida: true });
    });

    it('pasa si son distintas o si falta alguna', () => {
      expect(crear('Clave#2026', 'Nueva#2026').errors).toBeNull();
      expect(crear('', 'Nueva#2026').errors).toBeNull();
      expect(crear('Clave#2026', '').errors).toBeNull();
      expect(passwordDistintaValidator('a', 'b')(new FormGroup({}))).toBeNull();
    });
  });
});
