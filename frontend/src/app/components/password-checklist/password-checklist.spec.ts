import { TestBed } from '@angular/core/testing';
import { PasswordChecklist } from './password-checklist';

// Pruebas del componente PasswordChecklist
describe('PasswordChecklist', () => {
  function crear(valor: string | null) {
    const fixture = TestBed.createComponent(PasswordChecklist);
    fixture.componentRef.setInput('valor', valor);
    fixture.detectChanges();
    return fixture;
  }

  it('sin valor no cumple ninguna regla', () => {
    const fixture = crear(null);
    expect(fixture.componentInstance.cumplidas()).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('.regla.cumple').length).toBe(0);
  });

  it('marca las reglas que cumple una contrasena debil', () => {
    const fixture = crear('abc');
    expect(fixture.componentInstance.cumplidas()).toBe(3);
    expect(fixture.nativeElement.querySelector('.progress-bar').classList).not.toContain('bg-success');
  });

  it('con una contrasena segura cumple todo y la barra queda verde', () => {
    const fixture = crear('Clave#2026x');
    const componente = fixture.componentInstance;
    expect(componente.cumplidas()).toBe(componente.reglas().length);
    expect(fixture.nativeElement.querySelector('.progress-bar').classList).toContain('bg-success');
    expect(fixture.nativeElement.textContent).toContain('✓');
  });
});
