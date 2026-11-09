export const SCENARIOS = ['empty'] as const
export type Scenario = (typeof SCENARIOS)[number]

/** Scenario seeds for tests (06 §3). Grows phase by phase. */
export async function runScenario(scenario: Scenario): Promise<Record<string, unknown>> {
  switch (scenario) {
    case 'empty':
      return {}
  }
}
