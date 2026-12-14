import { FormControl } from '@angular/forms';
import { noSoloEspaciosValidator } from './texto.validators';

// Pruebas del validador que evita textos con solo espacios
describe('noSoloEspaciosValidator', () => {
  it('marca error cuando el texto son solo espacios', () => {
    expect(noSoloEspaciosValidator(new FormControl('    '))).toEqual({ soloEspacios: true });
  });

  it('acepta texto con contenido', () => {
    expect(noSoloEspaciosValidator(new FormControl('  hola  '))).toBeNull();
  });

  it('ignora valores vacios o que no son texto', () => {
    expect(noSoloEspaciosValidator(new FormControl(''))).toBeNull();
    expect(noSoloEspaciosValidator(new FormControl(5))).toBeNull();
    expect(noSoloEspaciosValidator(new FormControl(null))).toBeNull();
  });
});
