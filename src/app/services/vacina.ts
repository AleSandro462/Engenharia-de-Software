import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface VacinaPayload {
  animal_id: number;
  tipo: string;
  data_aplicacao: string;
  data_proxima_dose?: string | null;
  observacoes?: string | null;
}

export interface VacinaOut {
  id: number;
  animal_id: number;
  tipo: string;
  data_aplicacao: string;
  data_proxima_dose: string | null;
  observacoes: string | null;
  registrada_em: string;
  animal_nome: string;
  animal_especie: string;
  tutor_nome: string;
}

@Injectable({ providedIn: 'root' })
export class VacinaService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/vacinas';

  listar(animalId?: number): Observable<VacinaOut[]> {
    const filtro = animalId ? `?animal_id=${animalId}` : '';
    return this.http.get<VacinaOut[]>(`${this.apiUrl}/${filtro}`);
  }

  registrar(dados: VacinaPayload): Observable<VacinaOut> {
    return this.http.post<VacinaOut>(`${this.apiUrl}/`, dados);
  }

  excluir(id: number): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/${id}`);
  }
}
