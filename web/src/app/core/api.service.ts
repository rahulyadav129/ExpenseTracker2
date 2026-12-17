import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BudgetStatus, Category, Expense, ExpenseRequest } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:60252/api';

  getExpenses(categoryId?: number, from?: string, to?: string): Observable<Expense[]> {
    let params = new HttpParams();
    if (categoryId) params = params.set('categoryId', categoryId);
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<Expense[]>(`${this.baseUrl}/expenses`, { params });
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

  getBudgetStatus(categoryId: number, month: string): Observable<BudgetStatus> {
    const params = new HttpParams().set('month', month);
    return this.http.get<BudgetStatus>(`${this.baseUrl}/categories/${categoryId}/budget-status`, { params });
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/categories/${id}`);
  }
}
