import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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

  protected readonly expenses = signal<Expense[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly total = computed(() => this.expenses().reduce((sum, e) => sum + e.amount, 0));

  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly form = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    date: [this.today, [Validators.required, (c: AbstractControl) => (c.value > this.today ? { futureDate: true } : null)]],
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
    if (this.from() && this.to() && this.from() > this.to()) {
      this.expenses.set([]);
      this.error.set('"From" must not be later than "To".');
      return;
    }
    this.api.getExpenses(undefined, this.from(), this.to()).subscribe({
      next: (e) => this.expenses.set(e),
      error: () => this.error.set('Could not load expenses. Is the API running?'),
    });
  }
}
