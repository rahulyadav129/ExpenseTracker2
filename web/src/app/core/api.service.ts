import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Category, Expense, ExpenseRequest } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:60252/api';

  getExpenses(categoryId?: number): Observable<Expense[]> {
    const query = categoryId ? `?categoryId=${categoryId}` : '';
    return this.http.get<Expense[]>(`${this.baseUrl}/expenses${query}`);
  }

  createExpense(request: ExpenseRequest): Observable<Expense> {
    return this.http.post<Expense>(`${this.baseUrl}/expenses`, request);
  }

  deleteExpense(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/expenses/${id}`);
  }

  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.baseUrl}/categories`);
  }

  createCategory(name: string, monthlyBudget: number | null): Observable<Category> {
    return this.http.post<Category>(`${this.baseUrl}/categories`, { name, monthlyBudget });
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/categories/${id}`);
  }
}
