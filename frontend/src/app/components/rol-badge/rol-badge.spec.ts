import { TestBed } from '@angular/core/testing';
import { RolBadge } from './rol-badge';

// Pruebas del componente RolBadge
describe('RolBadge', () => {
  it('sin rol muestra Usuario', () => {
    const fixture = TestBed.createComponent(RolBadge);
    fixture.detectChanges();
    const badge: HTMLElement = fixture.nativeElement.querySelector('.badge');
    expect(badge.textContent).toBe('Usuario');
    expect(badge.classList).toContain('rol-usuario');
  });

  it('muestra la etiqueta en espanol del rol', () => {
    const fixture = TestBed.createComponent(RolBadge);
    fixture.componentRef.setInput('rol', 'ADMIN');
    fixture.detectChanges();
    const badge: HTMLElement = fixture.nativeElement.querySelector('.badge');
    expect(badge.textContent).toBe('Administrador');
    expect(badge.classList).toContain('rol-admin');
  });
});
