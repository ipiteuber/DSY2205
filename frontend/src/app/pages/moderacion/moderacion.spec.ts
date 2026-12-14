import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MODERACIONES_API, URL_FORO, URL_MODERACION, iniciarSesionComo } from '../../../testing/datos-prueba';
import {
  SIN_CONEXION,
  responderForo,
  responderHistorial,
  responderNormas,
  responderUsuarios,
} from '../../../testing/respuestas-api';
import { Moderacion } from '../../models/moderacion.model';
import { ModeracionPage } from './moderacion';

// Pruebas del panel de moderacion, que junta datos de los tres microservicios
describe('ModeracionPage', () => {
  let fixture: ComponentFixture<ModeracionPage>;
  let component: ModeracionPage;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  async function crear(idUsuario: number, cargar = true): Promise<void> {
    iniciarSesionComo(idUsuario);
    await TestBed.configureTestingModule({
      imports: [ModeracionPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ModeracionPage);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    if (cargar) {
      responderForo(http);
      responderUsuarios(http);
      responderNormas(http);
      responderHistorial(http);
      await fixture.whenStable();
    }
  }

  async function verPestana(texto: string): Promise<void> {
    const boton = Array.from(elemento.querySelectorAll<HTMLButtonElement>('.pestanas button')).find((b) => b.textContent?.trim() === texto)!;
    boton.click();
    await fixture.whenStable();
  }

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  describe('como administrador', () => {
    beforeEach(async () => crear(1));

    it('lista temas y comentarios ordenados por fecha y cuenta los baneados', () => {
      expect(component.temas().map((t) => t.idTema)).toEqual([2, 3, 1]);
      expect(component.comentarios().map((c) => c.idComentario)).toEqual([3, 2, 1]);
      expect(component.totalBaneados()).toBe(2);
      expect(elemento.textContent).toContain('2 contenidos baneados');
      expect(elemento.textContent).toContain('Como administrador puedes banear y restaurar contenido.');
    });

    it('filtra por estado', async () => {
      component.cambiarFiltro('BANEADO');
      expect(component.temas().map((t) => t.idTema)).toEqual([3]);
      expect(component.comentarios().map((c) => c.idComentario)).toEqual([3]);
      component.cambiarFiltro('ACTIVO');
      expect(component.temas().length).toBe(2);
      component.cambiarFiltro('TODOS');
      expect(component.temas().length).toBe(3);
    });

    it('con el filtro de baneados el admin solo ve la opcion de restaurar', async () => {
      component.cambiarFiltro('BANEADO');
      await fixture.whenStable();
      const restaurar = Array.from(elemento.querySelectorAll('tbody button')).map((b) => b.textContent?.trim());
      expect(restaurar).toEqual(['Restaurar']);
    });

    it('recorre todas las pestanas', async () => {
      await verPestana('Comentarios');
      expect(elemento.querySelectorAll('tbody tr').length).toBe(3);
      expect(elemento.textContent).toContain('Restaurar');
      await verPestana('Historial');
      expect(elemento.querySelectorAll('tbody tr').length).toBe(3);
      expect(elemento.textContent).toContain('Sin spam');
      expect(elemento.textContent).toContain('Restauración');
      await verPestana('Normas');
      expect(elemento.querySelectorAll('.norma-card').length).toBe(2);
      await verPestana('Temas');
      expect(elemento.querySelectorAll('tbody tr').length).toBe(3);
    });

    it('arma los textos de autor, tema y referencia del historial', () => {
      expect(component.autor(2)).toBe('mod_camila');
      expect(component.autor(99)).toBe('Usuario eliminado');
      expect(component.tituloTema(1)).toBe('¿Qué lenguaje aprender primero?');
      expect(component.tituloTema(50)).toBe('Tema eliminado');
      const [banTema, banComentario, restauracion] = MODERACIONES_API.map((m) => ({ tipoContenido: m.tipoContenido, idContenido: m.idContenido }) as Moderacion);
      expect(component.referencia(banTema)).toBe('Vendo cuentas baratas');
      expect(component.referencia(banComentario)).toBe('Comentario ofensivo de prueba.');
      expect(component.referencia(restauracion)).toBe('Comentario #99 (eliminado)');
      expect(component.referencia({ tipoContenido: 'TEMA', idContenido: 77 } as Moderacion)).toBe('Tema #77 (eliminado)');
    });

    it('recorta textos largos', () => {
      expect(component.recortar('corto', 10)).toBe('corto');
      expect(component.recortar('un texto bastante largo', 8)).toBe('un texto…');
    });

    it('banea un tema desde el modal y muestra el mensaje', async () => {
      component.abrir('TEMA', 1, 'BANEAR', 'Tema de prueba');
      await fixture.whenStable();
      responderNormas(http);
      await fixture.whenStable();
      const modal = elemento.querySelector('app-modal-moderacion')!;
      expect(modal.textContent).toContain('Banear tema');
      const select = modal.querySelector<HTMLSelectElement>('#idNorma')!;
      select.value = select.options[1].value;
      select.dispatchEvent(new Event('change'));
      const motivo = modal.querySelector<HTMLTextAreaElement>('#motivo')!;
      motivo.value = 'Incumple las normas';
      motivo.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      modal.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
      const post = http.expectOne(`${URL_MODERACION}/moderacion/temas/1/banear`);
      expect(post.request.body).toEqual({ idModerador: 1, idNorma: 1, motivo: 'Incumple las normas' });
      post.flush({ ...MODERACIONES_API[0], id: 10, idContenido: 1, idModerador: 1, fecha: '2026-12-01T10:00:00' });
      await fixture.whenStable();
      expect(elemento.querySelector('app-modal-moderacion')).toBeNull();
      expect(elemento.querySelector('.alert-success')?.textContent).toContain('Tema baneado correctamente.');
      expect(component.totalBaneados()).toBe(3);
      elemento.querySelector<HTMLButtonElement>('.alert-success .btn-close')!.click();
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-success')).toBeNull();
    });

    it('cerrar el modal sin resultado no muestra mensaje', async () => {
      component.abrir('COMENTARIO', 3, 'RESTAURAR', 'Comentario');
      await fixture.whenStable();
      component.cerrar(null);
      await fixture.whenStable();
      expect(elemento.querySelector('app-modal-moderacion')).toBeNull();
      expect(elemento.querySelector('.alert-success')).toBeNull();
    });

    it('cambiar de pestana borra el mensaje anterior', async () => {
      component.cerrar('Comentario restaurado correctamente.');
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-success')).not.toBeNull();
      component.cambiarPestana('historial');
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-success')).toBeNull();
    });
  });

  describe('como moderador', () => {
    beforeEach(async () => crear(2));

    it('no ofrece restaurar contenido', async () => {
      expect(elemento.textContent).toContain('Como moderador puedes banear contenido');
      component.cambiarFiltro('BANEADO');
      await fixture.whenStable();
      expect(elemento.textContent).toContain('Solo el administrador restaura');
      component.cambiarPestana('comentarios');
      await fixture.whenStable();
      expect(elemento.textContent).toContain('Solo el administrador restaura');
      expect(elemento.textContent).not.toContain('Restaurar');
    });

    it('abre el modal para banear un comentario desde la tabla', async () => {
      component.cambiarPestana('comentarios');
      await fixture.whenStable();
      elemento.querySelector<HTMLButtonElement>('tbody .btn-outline-danger')!.click();
      await fixture.whenStable();
      responderNormas(http);
      await fixture.whenStable();
      expect(elemento.querySelector('app-modal-moderacion')?.textContent).toContain('Banear comentario');
      expect(elemento.querySelectorAll('#idNorma option').length).toBe(3);
    });
  });

  it('muestra un error si algun microservicio no responde', async () => {
    await crear(1, false);
    http.expectOne(`${URL_MODERACION}/normas`).error(SIN_CONEXION);
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
    expect(http.match(() => true).every((r) => r.cancelled)).toBeTrue();
  });

  it('muestra las tablas vacias', async () => {
    await crear(1, false);
    http.match(() => true).forEach((r) => r.flush([]));
    await fixture.whenStable();
    expect(elemento.textContent).toContain('No hay temas con ese estado.');
    component.cambiarPestana('comentarios');
    await fixture.whenStable();
    expect(elemento.textContent).toContain('No hay comentarios con ese estado.');
  });
});
