import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { Category, CategoryBudgetStatus } from '../core/models';

@Component({
  selector: 'app-category-list',
  imports: [ReactiveFormsModule, CurrencyPipe],
  templateUrl: './category-list.html',
  styleUrl: './category-list.css',
})
export class CategoryList {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly categories = signal<Category[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly statuses = signal<Record<number, CategoryBudgetStatus>>({});
  protected readonly statusError = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(50)]),
    monthlyBudget: this.fb.control<number | null>(null, Validators.min(0)),
  });

  constructor() {
    this.load();
  }

  protected add(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, monthlyBudget } = this.form.getRawValue();
    this.api.createCategory(name, monthlyBudget).subscribe({
      next: () => {
        this.form.reset();
        this.load();
      },
      error: () => this.error.set('Could not add the category (it may already exist).'),
    });
  }

  protected remove(id: number): void {
    this.api.deleteCategory(id).subscribe({
      next: () => this.load(),
      error: () => this.error.set('Category still has expenses and cannot be deleted.'),
    });
  }

  private load(): void {
    this.error.set(null);
    this.api.getCategories().subscribe((categories) => {
      this.categories.set(categories);
      this.loadBudgetStatuses();
    });
  }

  // One request for every budgeted category, so the page makes a constant number of calls.
  private loadBudgetStatuses(): void {
    this.statusError.set(null);
    this.api.getBudgetStatuses(currentMonth()).subscribe({
      next: (list) =>
        this.statuses.set(Object.fromEntries(list.map((s) => [s.categoryId, s]))),
      error: () => this.statusError.set('Could not load the budget status of the categories.'),
    });
  }
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
