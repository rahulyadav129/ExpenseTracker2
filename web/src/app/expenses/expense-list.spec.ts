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
