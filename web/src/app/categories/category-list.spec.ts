import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiService } from '../core/api.service';
import { CategoryList } from './category-list';

// Tests for Jira ET-2 acceptance criterion 4 (decisions D8): the page asks once for the current month's
// status of the categories that have a budget and shows an "Over budget" badge for those over budget.
// The colour red is checked manually: unit tests cannot judge colour.

const categories = [
  { id: 1, name: 'Food', monthlyBudget: 100 },
  { id: 2, name: 'Transport', monthlyBudget: 50 },
  { id: 3, name: 'Other', monthlyBudget: null },
];

const statuses = [
  { categoryId: 1, budget: 100, spent: 130, remaining: -30, isOverBudget: true },
  { categoryId: 2, budget: 50, spent: 10, remaining: 40, isOverBudget: false },
];

describe('CategoryList budget badge', () => {
  let getBudgetStatuses: ReturnType<typeof vi.fn>;
  let root: HTMLElement;

  const rowFor = (name: string) =>
    Array.from(root.querySelectorAll('li')).find((li) => li.textContent?.includes(name))!;

  async function render(statusResult: unknown) {
    getBudgetStatuses = vi.fn(() => statusResult);
    await TestBed.configureTestingModule({
      imports: [CategoryList],
      providers: [
        {
          provide: ApiService,
          useValue: {
            getCategories: () => of(categories),
            getBudgetStatuses,
            createCategory: vi.fn(),
            deleteCategory: vi.fn(),
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(CategoryList);
    root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
  });

  afterEach(() => vi.useRealTimers());

  describe('when the statuses load', () => {
    beforeEach(() => render(of(statuses)));

    it('[ET-2-AC4] shows an "Over budget" badge for a category over its budget', () => {
      const badge = rowFor('Food').querySelector('.over-budget');
      expect(badge?.textContent?.trim()).toBe('Over budget');
    });

    it('[ET-2-AC4] shows no badge for a category under its budget', () => {
      expect(rowFor('Transport').querySelector('.over-budget')).toBeNull();
    });

    it('[ET-2-AC4] shows no badge for a category without a budget', () => {
      expect(rowFor('Other').querySelector('.over-budget')).toBeNull();
    });

    it('[ET-2-AC4] makes one request for the current month as yyyy-MM', () => {
      expect(getBudgetStatuses).toHaveBeenCalledTimes(1);
      expect(getBudgetStatuses).toHaveBeenCalledWith('2026-12');
    });
  });

  describe('when loading the statuses fails', () => {
    beforeEach(() => render(throwError(() => new Error('boom'))));

    it('shows a message and still lists the categories without badges', () => {
      expect(root.querySelector('[role="alert"]')?.textContent).toContain(
        'Could not load the budget status',
      );
      expect(rowFor('Food')).toBeTruthy();
      expect(root.querySelector('.over-budget')).toBeNull();
    });
  });
});
