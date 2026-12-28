/** Versioniertes Regelwerk. Wird beim Start als Kopie in die Session übernommen. */
export interface Ruleset {
  id: string;
  version: number;
  name: string;
  /** Wer diese Punktzahl zuerst erreicht, gewinnt. */
  targetPoints: number;
  pointsPerRound: number;
  /** Münzen des Herausforderers. Sind sie weg, gewinnt der Showmaster. */
  coins: number;
}
export const COIN_CHOICES = [1, 2, 3] as const;
export const STANDARD_RULES: Ruleset = { id: 'finale-muenzen', version: 2, name: 'Finale mit Münzen', targetPoints: 5, pointsPerRound: 1, coins: 3 };
export const rulesWithCoins = (coins: number): Ruleset => ({ ...STANDARD_RULES, coins });
