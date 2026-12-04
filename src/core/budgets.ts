// Token budgets for anything an AI loads (docs/SPEC.md section 8).
// Every teammate pays for these tokens on every request, so we keep them small.

export const DEFAULT_BUDGETS = {
  agentsBlock: 600,
  brief: 500,
  task: 300,
  laneAgents: 150,
  rulesSection: 400,
  pointer: 20,
} as const;

export type BudgetKey = keyof typeof DEFAULT_BUDGETS;
export type Budgets = Partial<Record<BudgetKey, number>>;

export function isBudgetKey(key: string): key is BudgetKey {
  return Object.hasOwn(DEFAULT_BUDGETS, key);
}

/** The budget for `key`: the team's override from settings, or our default. */
export function budgetFor(overrides: Budgets, key: BudgetKey): number {
  return overrides[key] ?? DEFAULT_BUDGETS[key];
}
