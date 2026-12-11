import { Routes } from '@angular/router';
import { CategoryList } from './categories/category-list';
import { ExpenseList } from './expenses/expense-list';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'expenses' },
  { path: 'expenses', component: ExpenseList },
  { path: 'categories', component: CategoryList },
];
