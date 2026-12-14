import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Tema } from '../../models/tema.model';
import { ForoService } from '../../services/foro.service';
import { UsuarioService } from '../../services/usuario.service';
import { responderForo, responderUsuarios } from '../../../testing/respuestas-api';
import { TemaCard } from './tema-card';

// Pruebas del componente TemaCard
describe('TemaCard', () => {
  let http: HttpTestingController;
  let foro: ForoService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    foro = TestBed.inject(ForoService);
    foro.cargar().subscribe();
    responderForo(http);
    TestBed.inject(UsuarioService).cargarUsuarios().subscribe();
    responderUsuarios(http);
  });

  afterEach(() => http.verify());

  function crear(tema: Tema, mostrarCategoria = true): ComponentFixture<TemaCard> {
    const fixture = TestBed.createComponent(TemaCard);
    fixture.componentRef.setInput('tema', tema);
    fixture.componentRef.setInput('mostrarCategoria', mostrarCategoria);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra titulo, categoria, autor y contadores', () => {
    const fixture = crear(foro.tema(1)!);
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('¿Qué lenguaje aprender primero?');
    expect(fixture.nativeElement.querySelector('.badge-categoria').textContent).toContain('Tecnología');
    expect(texto).toContain('juanito_dev');
    expect(fixture.componentInstance.totalComentarios()).toBe(2);
    expect(fixture.nativeElement.querySelector('article').classList).not.toContain('baneado');
  });

  it('oculta la categoria cuando se pide y marca los temas baneados', () => {
    const fixture = crear(foro.tema(3)!, false);
    expect(fixture.nativeElement.querySelector('.badge-categoria')).toBeNull();
    expect(fixture.nativeElement.querySelector('article').classList).toContain('baneado');
    expect(fixture.nativeElement.textContent).toContain('Baneado');
  });

  it('recorta el contenido largo y avisa si el autor ya no existe', () => {
    const largo: Tema = { ...foro.tema(1)!, idCategoria: 99, idUsuario: 99, contenido: 'a'.repeat(200) };
    const fixture = crear(largo);
    expect(fixture.componentInstance.resumen()).toBe('a'.repeat(140) + '…');
    expect(fixture.componentInstance.autor()).toBe('Usuario eliminado');
    expect(fixture.nativeElement.querySelector('.badge-categoria')).toBeNull();
  });
});
