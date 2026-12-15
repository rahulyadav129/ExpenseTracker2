import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { Category, Expense } from '../core/models';

@Component({
  selector: 'app-expense-list',
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe],
  templateUrl: './expense-list.html',
  styleUrl: './expense-list.css',
})
export class ExpenseList {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);

  protected readonly expenses = signal<Expense[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly total = computed(() => this.expenses().reduce((sum, e) => sum + e.amount, 0));

  protected readonly form = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    date: [new Date().toISOString().slice(0, 10), Validators.required],
    note: ['', Validators.maxLength(200)],
    categoryId: [0, [Validators.required, Validators.min(1)]],
  });

  protected readonly from = signal('');
  protected readonly to = signal('');

  constructor() {
    this.api.getCategories().subscribe((c) => this.categories.set(c));
    this.load();
  }

  protected add(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { amount, date, note, categoryId } = this.form.getRawValue();
    this.api.createExpense({ amount, date, note: note || null, categoryId: Number(categoryId) }).subscribe({
      next: () => {
        this.form.patchValue({ amount: 0, note: '' });
        this.load();
      },
      error: () => this.error.set('Could not save the expense.'),
    });
  }

  protected remove(id: number): void {
    this.api.deleteExpense(id).subscribe({
      next: () => this.load(),
      error: () => this.error.set('Could not delete the expense.'),
    });
  }

  protected setFrom(value: string): void {
    this.from.set(value);
    this.load();
  }

  protected setTo(value: string): void {
    this.to.set(value);
    this.load();
  }

  protected clearFilter(): void {
    this.from.set('');
    this.to.set('');
    this.load();
  }

  private load(): void {
    this.error.set(null);
    const params = new URLSearchParams();
    if (this.from()) params.set('from', this.from());
    if (this.to()) params.set('to', this.to());
    const query = params.toString() ? `?${params}` : '';
    this.http.get<Expense[]>(`http://localhost:60252/api/expenses${query}`).subscribe({
      next: (e) => this.expenses.set(e),
      error: () => this.error.set('Could not load expenses. Is the API running?'),
    });
  }
}
