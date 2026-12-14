import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { COMENTARIOS_API, TEMAS_API, URL_FORO, URL_MODERACION, iniciarSesionComo } from '../../../../testing/datos-prueba';
import { SIN_CONEXION, responderForo, responderNormas, responderUsuarios } from '../../../../testing/respuestas-api';
import { TemaDetalle } from './tema-detalle';

// Pruebas del detalle de un tema: Visitas, comentarios y acciones segun el rol
describe('TemaDetalle', () => {
  let fixture: ComponentFixture<TemaDetalle>;
  let component: TemaDetalle;
  let http: HttpTestingController;
  let router: Router;
  let elemento: HTMLElement;

  async function crear(idUsuario: number | null, idTema: number, cargar = true): Promise<void> {
    iniciarSesionComo(idUsuario);
    await TestBed.configureTestingModule({
      imports: [TemaDetalle],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(TemaDetalle);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    fixture.componentRef.setInput('id', String(idTema));
    fixture.detectChanges();
    if (cargar) {
      responderForo(http);
      responderUsuarios(http);
      await fixture.whenStable();
    }
  }

  function responderVisita(idTema: number, visitas: number): void {
    const tema = TEMAS_API.find((t) => t.id === idTema)!;
    http.expectOne(`${URL_FORO}/temas/${idTema}`).flush({ tema: { ...tema, visitas }, totalComentarios: 0, comentarios: [] });
  }

  function botonCon(texto: string): HTMLButtonElement | undefined {
    return Array.from(elemento.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto);
  }

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  describe('como autor del tema', () => {
    beforeEach(async () => {
      await crear(3, 1);
      responderVisita(1, 13);
      await fixture.whenStable();
    });

    it('muestra el tema y suma la visita que devuelve ms-foro', () => {
      expect(component.tema()?.visitas).toBe(13);
      expect(component.categoria()?.nombre).toBe('Tecnología');
      expect(component.esAutor()).toBeTrue();
      expect(component.comentarios().length).toBe(2);
      expect(elemento.querySelector('h1')?.textContent).toContain('¿Qué lenguaje aprender primero?');
      expect(elemento.textContent).toContain('13 visitas');
      expect(botonCon('Banear tema')).toBeUndefined();
    });

    it('obtiene el autor y su rol', () => {
      expect(component.autor(2)).toBe('mod_camila');
      expect(component.rolAutor(2)).toBe('MODERADOR');
      expect(component.rolAutor(99)).toBeNull();
      expect(component.esMio(component.comentarios()[1])).toBeTrue();
      expect(component.esMio(component.comentarios()[0])).toBeFalse();
    });

    it('no publica un comentario vacio', () => {
      component.comentar();
      expect(component.form.controls.contenido.touched).toBeTrue();
      http.expectNone(`${URL_FORO}/temas/1/comentarios`);
    });

    it('publica un comentario con POST', async () => {
      component.form.setValue({ contenido: '  Muy buen tema  ' });
      component.comentar();
      const post = http.expectOne(`${URL_FORO}/temas/1/comentarios`);
      expect(post.request.method).toBe('POST');
      expect(post.request.body).toEqual({ contenido: 'Muy buen tema', idUsuario: 3 });
      post.flush({ id: 10, idTema: 1, idUsuario: 3, contenido: 'Muy buen tema', fecha: '2026-12-01T10:00:00', estado: 'ACTIVO' });
      await fixture.whenStable();
      expect(component.comentarios().length).toBe(3);
      expect(component.form.controls.contenido.value).toBe('');
      expect(elemento.querySelector('.alert-success')?.textContent).toContain('Comentario publicado correctamente.');
      elemento.querySelector<HTMLButtonElement>('.alert-success .btn-close')!.click();
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-success')).toBeNull();
    });

    it('muestra el error si ms-foro rechaza el comentario', async () => {
      component.form.setValue({ contenido: 'Comentario nuevo' });
      component.comentar();
      http.expectOne(`${URL_FORO}/temas/1/comentarios`).flush({ mensaje: 'No se puede comentar un tema baneado' }, { status: 400, statusText: 'Bad Request' });
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se puede comentar un tema baneado');
      elemento.querySelector<HTMLButtonElement>('.alert-danger .btn-close')!.click();
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-danger')).toBeNull();
    });

    it('elimina su comentario solo si confirma', async () => {
      const confirmar = spyOn(window, 'confirm').and.returnValue(false);
      const mio = component.comentarios()[1];
      component.eliminarComentario(mio);
      http.expectNone(`${URL_FORO}/comentarios/${mio.idComentario}`);
      confirmar.and.returnValue(true);
      component.eliminarComentario(mio);
      const borrar = http.expectOne(`${URL_FORO}/comentarios/${mio.idComentario}`);
      expect(borrar.request.method).toBe('DELETE');
      borrar.flush(null);
      await fixture.whenStable();
      expect(component.comentarios().length).toBe(1);
      expect(elemento.querySelector('.alert-success')?.textContent).toContain('Comentario eliminado.');
    });

    it('muestra el error si no puede eliminar el comentario', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      component.eliminarComentario(component.comentarios()[1]);
      http.expectOne(`${URL_FORO}/comentarios/2`).error(SIN_CONEXION);
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
    });

    it('elimina el tema y vuelve a mis temas', async () => {
      const confirmar = spyOn(window, 'confirm').and.returnValue(false);
      component.eliminarTema();
      http.expectNone(`${URL_FORO}/temas/1`);
      confirmar.and.returnValue(true);
      botonCon('Eliminar')!.click();
      const borrar = http.expectOne({ method: 'DELETE', url: `${URL_FORO}/temas/1` });
      borrar.flush(null);
      expect(router.navigate).toHaveBeenCalledWith(['/mis-temas'], { queryParams: { eliminado: 1 } });
    });

    it('muestra el error si no puede eliminar el tema', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      component.eliminarTema();
      http.expectOne({ method: 'DELETE', url: `${URL_FORO}/temas/1` }).flush({ mensaje: 'No existe el tema' }, { status: 404, statusText: 'Not Found' });
      await fixture.whenStable();
      expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No existe el tema');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('vuelve a cargar al cambiar el id de la ruta', async () => {
      fixture.componentRef.setInput('id', '2');
      fixture.detectChanges();
      responderForo(http);
      responderUsuarios(http);
      await fixture.whenStable();
      responderVisita(2, 31);
      await fixture.whenStable();
      expect(component.tema()?.titulo).toBe('Mejores juegos indie');
      expect(component.esAutor()).toBeFalse();
    });
  });

  it('ignora el error al registrar la visita', async () => {
    await crear(3, 1);
    http.expectOne(`${URL_FORO}/temas/1`).flush({ mensaje: 'Error' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')).toBeNull();
    expect(component.tema()?.visitas).toBe(12);
  });

  it('un usuario no puede ver un tema baneado', async () => {
    await crear(3, 3);
    http.expectNone(`${URL_FORO}/temas/3`);
    expect(component.visible()).toBeFalse();
    expect(elemento.textContent).toContain('Este tema no está disponible');
  });

  it('el moderador ve el tema baneado pero no lo puede restaurar', async () => {
    await crear(2, 3);
    http.expectNone(`${URL_FORO}/temas/3`);
    expect(component.visible()).toBeTrue();
    expect(elemento.textContent).toContain('Baneado: Solo visible para moderación');
    expect(elemento.textContent).toContain('Este tema está baneado: No se pueden agregar comentarios.');
    expect(botonCon('Restaurar tema')).toBeUndefined();
    expect(botonCon('Banear tema')).toBeUndefined();
  });

  it('el admin ve comentarios baneados y puede restaurar o banear', async () => {
    await crear(1, 2);
    responderVisita(2, 31);
    await fixture.whenStable();
    expect(component.comentarios().map((c) => c.idComentario)).toEqual([COMENTARIOS_API[2].id]);
    expect(botonCon('Restaurar')).toBeDefined();
    expect(botonCon('Banear tema')).toBeDefined();
    expect(botonCon('Eliminar')).toBeDefined();
    botonCon('Banear tema')!.click();
    await fixture.whenStable();
    responderNormas(http);
    await fixture.whenStable();
    expect(elemento.querySelector('app-modal-moderacion')?.textContent).toContain('Banear tema');
    component.cerrarModeracion(null);
    await fixture.whenStable();
    expect(elemento.querySelector('app-modal-moderacion')).toBeNull();
    expect(elemento.querySelector('.alert-success')).toBeNull();
    component.abrirModeracion('COMENTARIO', 3, 'RESTAURAR', 'Comentario');
    await fixture.whenStable();
    http.expectNone(`${URL_MODERACION}/normas`);
    component.cerrarModeracion('Comentario restaurado correctamente.');
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-success')?.textContent).toContain('Comentario restaurado correctamente.');
  });

  it('el admin ve el boton para restaurar un tema baneado', async () => {
    await crear(1, 3);
    expect(botonCon('Restaurar tema')).toBeDefined();
  });

  it('avisa cuando el tema no existe', async () => {
    await crear(3, 99);
    expect(elemento.textContent).toContain('Tema no encontrado');
    component.comentar();
    component.eliminarTema();
    expect(component.form.controls.contenido.touched).toBeTrue();
    expect(component.categoria()).toBeUndefined();
    expect(component.comentarios()).toEqual([]);
  });

  it('sin sesion no puede comentar', async () => {
    await crear(null, 1);
    responderVisita(1, 13);
    component.form.setValue({ contenido: 'Hola a todos' });
    component.comentar();
    http.expectNone(`${URL_FORO}/temas/1/comentarios`);
    expect(component.esAutor()).toBeFalse();
  });

  it('muestra un error si ms-foro no responde', async () => {
    await crear(3, 1, false);
    http.expectOne(`${URL_FORO}/categorias`).error(SIN_CONEXION);
    await fixture.whenStable();
    expect(http.match(() => true).every((r) => r.cancelled)).toBeTrue();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
    expect(elemento.textContent).toContain('Tema no encontrado');
  });
});
