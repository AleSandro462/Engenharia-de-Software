import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Usuario } from './auth';

export type Perfil = 'administrador' | 'recepcionista' | 'veterinario';

export interface UsuarioNovo {
  nome: string;
  email: string;
  senha: string;
}

// Campos omitidos não são alterados; a senha só muda se for enviada
export interface UsuarioAlteracao {
  nome?: string;
  email?: string;
  perfil?: Perfil;
  senha?: string;
}

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/usuarios/';

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.apiUrl);
  }

  buscar(id: number): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.apiUrl}${id}`);
  }

  cadastrar(usuario: UsuarioNovo): Observable<Usuario> {
    return this.http.post<Usuario>(this.apiUrl, usuario);
  }

  atualizar(id: number, dados: UsuarioAlteracao): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.apiUrl}${id}`, dados);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}${id}`);
  }
}
