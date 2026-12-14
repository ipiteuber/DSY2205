import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { ErrorCampo } from './error-campo';

// Pruebas del componente ErrorCampo
describe('ErrorCampo', () => {
  let fixture: ComponentFixture<ErrorCampo>;
  let componente: ErrorCampo;

  function crear(control: FormControl, mensajes: Record<string, string> = {}, errorExtra: string | null = null): void {
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('mensajes', mensajes);
    fixture.componentRef.setInput('errorExtra', errorExtra);
    fixture.detectChanges();
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(ErrorCampo);
    componente = fixture.componentInstance;
  });

  it('no muestra nada si el campo no fue tocado', () => {
    crear(new FormControl('', Validators.required));
    expect(componente.mensaje()).toBeNull();
    expect(fixture.nativeElement.querySelector('.invalid-feedback')).toBeNull();
  });

  it('muestra el mensaje de campo obligatorio cuando se toca', () => {
    const control = new FormControl('', Validators.required);
    control.markAsTouched();
    crear(control);
    expect(fixture.nativeElement.querySelector('.invalid-feedback').textContent).toContain('Este campo es obligatorio.');
  });

  it('usa el mensaje personalizado si viene en mensajes', () => {
    const control = new FormControl('', Validators.required);
    control.markAsDirty();
    crear(control, { required: 'Escribe algo.' });
    expect(componente.mensaje()).toBe('Escribe algo.');
  });

  it('arma los mensajes de largo con los datos del error', () => {
    const corto = new FormControl('ab', Validators.minLength(5));
    corto.markAsTouched();
    crear(corto);
    expect(componente.mensaje()).toBe('Debe tener al menos 5 caracteres (llevas 2).');

    const largo = new FormControl('abcdef', Validators.maxLength(3));
    largo.markAsTouched();
    crear(largo);
    expect(componente.mensaje()).toBe('No puede superar los 3 caracteres.');
  });

  it('tiene mensajes para cada error conocido', () => {
    const casos: [string, string][] = [
      ['requiredTrue', 'Debes aceptar para continuar.'],
      ['email', 'Ingresa un correo electrónico válido.'],
      ['pattern', 'El formato ingresado no es válido.'],
      ['soloEspacios', 'No puede contener solo espacios.'],
      ['nombreUsuarioTomado', 'Ese nombre de usuario ya está registrado.'],
      ['emailTomado', 'Ese correo electrónico ya está registrado.'],
      ['passwordInsegura', 'La contraseña no cumple todos los requisitos de seguridad.'],
    ];
    for (const [clave, texto] of casos) {
      const control = new FormControl('x');
      control.setErrors({ [clave]: true });
      control.markAsTouched();
      crear(control);
      expect(componente.mensaje()).toBe(texto);
    }
  });

  it('usa un mensaje generico para errores desconocidos', () => {
    const control = new FormControl('x');
    control.setErrors({ otroError: true });
    control.markAsTouched();
    crear(control);
    expect(componente.mensaje()).toBe('El valor ingresado no es válido.');
  });

  it('muestra el error del grupo solo cuando el campo fue tocado', () => {
    const control = new FormControl('valor');
    control.markAsDirty();
    crear(control, {}, 'Las contraseñas no coinciden.');
    expect(componente.mensaje()).toBeNull();

    control.markAsTouched();
    crear(control, {}, 'Las contraseñas no coinciden.');
    expect(componente.mensaje()).toBe('Las contraseñas no coinciden.');
  });
});
