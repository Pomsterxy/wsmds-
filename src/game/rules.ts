/** Versioniertes Regelwerk. Wird beim Start als Kopie in die Session übernommen. */
export interface Ruleset {
  id: string;
  version: number;
  name: string;
  regularRounds: number;
  championStart: number;
  challengerStart: number;
  pointsCorrect: number;
  riskUses: number;
  riskPointsCorrect: number;
  riskPointsWrong: number;
  minimumScore: number;
}

export const STANDARD_RULES: Ruleset = {
  id: 'final-duell-standard',
  version: 1,
  name: 'Final-Duell Standard',
  regularRounds: 8,
  championStart: 2,
  challengerStart: 0,
  pointsCorrect: 2,
  riskUses: 2,
  riskPointsCorrect: 3,
  riskPointsWrong: -1,
  minimumScore: 0,
};
