import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Expense } from '../core/models';
import { ExpenseList } from './expense-list';

const expense = (id: number, amount: number, date: string): Expense => ({
  id,
  amount,
  date,
  note: null,
  categoryId: 1,
  categoryName: 'Food',
});

describe('ExpenseList date filter', () => {
  let getExpenses: ReturnType<typeof vi.fn>;
  let root: HTMLElement;
  let fixture: ReturnType<typeof TestBed.createComponent<ExpenseList>>;

  const setDate = async (label: string, value: string) => {
    const input = Array.from(root.querySelectorAll<HTMLInputElement>('.filter label'))
      .find((l) => l.textContent?.includes(label))!
      .querySelector('input')!;
    input.value = value;
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const totalText = () => root.querySelector('tfoot th.num')?.textContent?.trim();

  beforeEach(async () => {
    getExpenses = vi.fn((_c?: number, from?: string) =>
      of(from ? [expense(2, 5, '2025-03-10')] : [expense(1, 10, '2025-01-10'), expense(2, 5, '2025-03-10')]),
    );
    await TestBed.configureTestingModule({
      imports: [ExpenseList],
      providers: [
        {
          provide: ApiService,
          useValue: { getExpenses, getCategories: () => of([]), createExpense: vi.fn(), deleteExpense: vi.fn() },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ExpenseList);
    root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('shows the unfiltered total initially', () => {
    expect(totalText()).toContain('15.00');
  });

  it('passes From to the API and the total reflects only filtered expenses', async () => {
    await setDate('From', '2025-03-01');
    expect(getExpenses).toHaveBeenLastCalledWith(undefined, '2025-03-01', '');
    expect(totalText()).toContain('5.00');
    expect(totalText()).not.toContain('15.00');
  });

  it('passes To to the API', async () => {
    await setDate('To', '2025-03-31');
    expect(getExpenses).toHaveBeenLastCalledWith(undefined, '', '2025-03-31');
  });

  it('Clear resets both dates and reloads everything', async () => {
    await setDate('From', '2025-03-01');
    (Array.from(root.querySelectorAll('.filter button')).find((b) => b.textContent === 'Clear') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getExpenses).toHaveBeenLastCalledWith(undefined, '', '');
    expect(totalText()).toContain('15.00');
  });

  it('shows an error, empties the list and skips the API call when From is later than To', async () => {
    await setDate('To', '2025-01-01');
    const calls = getExpenses.mock.calls.length;
    await setDate('From', '2025-03-01');
    expect(getExpenses.mock.calls.length).toBe(calls);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('must not be later');
    expect(root.querySelectorAll('tbody tr td.num').length).toBe(0);
  });
});

describe('ExpenseList future-dated expenses', () => {
  let createExpense: ReturnType<typeof vi.fn>;
  let fixture: ReturnType<typeof TestBed.createComponent<ExpenseList>>;
  let root: HTMLElement;

  const iso = (offsetDays: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  const submitWithDate = async (date: string) => {
    const dateInput = root.querySelector<HTMLInputElement>('.expense-form input[type="date"]')!;
    dateInput.value = date;
    dateInput.dispatchEvent(new Event('input'));
    const amount = root.querySelector<HTMLInputElement>('.expense-form input[type="number"]')!;
    amount.value = '5';
    amount.dispatchEvent(new Event('input'));
    const category = root.querySelector<HTMLSelectElement>('.expense-form select')!;
    category.value = '1';
    category.dispatchEvent(new Event('change'));
    root.querySelector<HTMLFormElement>('.expense-form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    createExpense = vi.fn(() => of(expense(1, 5, iso(0))));
    await TestBed.configureTestingModule({
      imports: [ExpenseList],
      providers: [
        {
          provide: ApiService,
          useValue: {
            getExpenses: () => of([]),
            getCategories: () => of([{ id: 1, name: 'Food', monthlyBudget: null }]),
            createExpense,
            deleteExpense: vi.fn(),
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ExpenseList);
    root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('[ET-3-AC3] the date input has max set to today', () => {
    const input = root.querySelector<HTMLInputElement>('.expense-form input[type="date"]')!;
    expect(input.max).toBe(iso(0));
  });

  it('[ET-3-AC1] rejects a future date with a message and does not call the API', async () => {
    await submitWithDate(iso(1));
    expect(createExpense).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('must not be in the future');
  });

  it('[ET-3-AC2] accepts today', async () => {
    await submitWithDate(iso(0));
    expect(createExpense).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });
});
