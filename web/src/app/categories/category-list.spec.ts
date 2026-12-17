import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '../core/api.service';
import { CategoryList } from './category-list';

// Tests for Jira ET-2 acceptance criterion 4 (decisions D8): the page asks for the current month's
// status of each category that has a budget and shows an "Over budget" badge for those over budget.
// The colour red is checked manually: unit tests cannot judge colour.

const categories = [
  { id: 1, name: 'Food', monthlyBudget: 100 },
  { id: 2, name: 'Transport', monthlyBudget: 50 },
  { id: 3, name: 'Other', monthlyBudget: null },
];

describe('CategoryList budget badge', () => {
  let getBudgetStatus: ReturnType<typeof vi.fn>;
  let root: HTMLElement;

  const rowFor = (name: string) =>
    Array.from(root.querySelectorAll('li')).find((li) => li.textContent?.includes(name))!;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));

    getBudgetStatus = vi.fn((id: number) =>
      of(
        id === 1
          ? { budget: 100, spent: 130, remaining: -30, isOverBudget: true }
          : { budget: 50, spent: 10, remaining: 40, isOverBudget: false },
      ),
    );
    await TestBed.configureTestingModule({
      imports: [CategoryList],
      providers: [
        {
          provide: ApiService,
          useValue: {
            getCategories: () => of(categories),
            getBudgetStatus,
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
  });

  afterEach(() => vi.useRealTimers());

  it('[ET-2-AC4] shows an "Over budget" badge for a category over its budget', () => {
    const badge = rowFor('Food').querySelector('.over-budget');
    expect(badge?.textContent?.trim()).toBe('Over budget');
  });

  it('[ET-2-AC4] shows no badge for a category under its budget', () => {
    expect(rowFor('Transport').querySelector('.over-budget')).toBeNull();
  });

  it('[ET-2-AC4] does not request a status for a category without a budget', () => {
    expect(getBudgetStatus).not.toHaveBeenCalledWith(3, expect.anything());
    expect(rowFor('Other').querySelector('.over-budget')).toBeNull();
  });

  it('[ET-2-AC4] requests the current month as yyyy-MM', () => {
    expect(getBudgetStatus).toHaveBeenCalledWith(1, '2026-12');
    expect(getBudgetStatus).toHaveBeenCalledWith(2, '2026-12');
  });
});
