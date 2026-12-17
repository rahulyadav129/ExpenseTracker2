export interface Category {
  id: number;
  name: string;
  monthlyBudget: number | null;
}

export interface Expense {
  id: number;
  amount: number;
  date: string; // ISO yyyy-MM-dd
  note: string | null;
  categoryId: number;
  categoryName: string;
}

export type ExpenseRequest = Pick<Expense, 'amount' | 'date' | 'note' | 'categoryId'>;

export interface CategoryBudgetStatus {
  categoryId: number;
  budget: number | null;
  spent: number;
  remaining: number | null;
  isOverBudget: boolean;
}
