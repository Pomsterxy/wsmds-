/*
 * Freigegebene Moderationstexte für Margot. Platzhalter in {} werden ausschließlich mit geprüften
 * Werten aus der Engine gefüllt. Welcher Text zu welcher Lage passt, entscheidet remarks.ts.
 *
 * Regeln für neue Sätze: Sag, was gerade passiert ist oder wer jetzt handelt. Keine Füllsätze.
 * Der Witz geht über das Spiel, nie über eine falsche Antwort.
 */
type Tone = 'plain' | 'humorous' | 'dramatic';
type Lines = { plain: string[]; humorous?: string[]; dramatic?: string[] };

export const SCRIPT = {
  intro: {
    plain: ['Guten Abend. Ich bin Margot, und eine Person verlässt diesen Tisch heute mit der Show.', 'Willkommen im Finale. Ich bin Margot. Ich stelle die Fragen, ihr liefert die Zettel.'],
    humorous: ['Guten Abend. Ich bin Margot. Ich kenne alle Antworten, aber mich fragt ja niemand.', 'Willkommen im Finale. Ich bin Margot, und ich habe eure Pokergesichter schon gesehen. Da geht noch was.'],
    dramatic: ['Zwei Personen. Eine Show. Ich bin Margot, und heute wird sie vergeben.'],
  },
  roles: {
    plain: ['{champion} hat die Show, {challenger} will sie. {target} Punkte entscheiden.', '{champion} verteidigt, {challenger} greift an. Wer zuerst {target} Punkte hat, bekommt die Show.'],
    humorous: ['{champion} hat die Show und möchte sie behalten. {challenger} sieht das anders. {target} Punkte klären das.'],
  },
  roundFirst: { plain: ['Wir fangen an. {category}.', 'Erste Frage, erstes Thema: {category}.'], humorous: ['Zum Aufwärmen: {category}.'] },
  roundStart: {
    plain: ['Frage {n}: {category}.', '{category}. Frage {n}.', 'Nächstes Thema: {category}.'],
    humorous: ['{category}. Wer jetzt zu früh lächelt, hat schon verloren.', 'Frage {n}, {category}. Ich sehe, wer gerade innerlich jubelt.', '{category}. Bluffen zählt hier übrigens auch als Fachwissen.'],
    dramatic: ['Frage {n}. {category}. Ab hier tut jeder Fehler weh.'],
  },
  roundMatch: { plain: ['{category}. Das könnte die letzte Frage sein.', 'Frage {n}, {category}. Danach kann Schluss sein.'], dramatic: ['{category}. Vielleicht zum letzten Mal heute.'] },
  thinkFirst: { plain: ['Schreibt verdeckt auf, was ihr wisst. Dann tippt jede Person auf ihre Seite.', 'Jetzt schreiben, und zwar verdeckt. Wer fertig ist, tippt auf die eigene Seite.'] },
  think: {
    plain: ['Ihr schreibt, ich schweige.', 'Stifte raus, Zettel verdecken.', 'Jetzt seid ihr dran.'],
    humorous: ['Ein leerer Zettel sieht zugefaltet genauso gut aus.', 'Bitte leise denken. Das Gegenüber hört mit.', 'Schreibt etwas auf. Oder tut wenigstens so.'],
  },
  locked: { plain: ['Stifte weg. {challenger} zeigt zuerst.', 'Das gilt jetzt. {challenger} macht den Anfang.'], humorous: ['Stifte weg. {challenger} zuerst, {champion} schaut bitte unschuldig.'] },
  capture: { plain: ['{who}, was steht auf deinem Zettel?', '{who}, lies vor. Wort für Wort.'] },
  showSlip: { plain: ['{who}, dreh deinen Zettel um.', 'Dein Zettel, {who}.'], dramatic: ['{who}. Zettel auf den Tisch.'] },
  checking: { plain: ['Ich vergleiche.', 'Das schaue ich mir an.'] },
  compare: { plain: ['Richtig ist {solution}. Steht das bei {who}?', 'Gesucht war {solution}. {who}, hast du das?'] },
  compareHost: { plain: ['Gesucht war {solution}. Und, {who}?', '{solution} müsste da stehen. {who}?'] },
  unsure: { plain: ['Das ist Auslegungssache. Entscheidet ihr, ob das gilt.', 'Hier lege ich mich nicht fest. Gilt das?'] },
  solution: { plain: ['Richtig ist {solution}.', 'Gesucht war {solution}.'] },
  chalRight: { plain: ['Stimmt. Punkt für {challenger}.', '{challenger} hat es. Ein Punkt.'], humorous: ['Stimmt. {challenger} tut jetzt so, als wäre das leicht gewesen.'], dramatic: ['Richtig. {challenger} greift nach der Show.'] },
  chalStreak: { plain: ['{n} richtige in Folge für {challenger}. Das ist kein Zufall mehr.', 'Schon wieder richtig. {n} am Stück, {challenger}.'] },
  chalBack: { plain: ['{challenger} ist wieder da. Punkt.', 'Da ist er wieder, der Punkt für {challenger}.'] },
  chalWrong: { plain: ['Leider nein. Aber {champion} muss es auch erst mal wissen.', 'Kein Punkt für {challenger}. Noch ist nichts verloren.'], humorous: ['Nein. Schöne Handschrift, {challenger}, aber nein.'], dramatic: ['Nicht richtig. Jetzt kommt es auf dein Gespür an, {challenger}.'] },
  doubt: {
    plain: ['{challenger}, sieh {champion} an. Wissen oder Bluff?', 'Hat {champion} die Antwort? Deine Entscheidung, {challenger}.', '{champion} sagt nichts. {challenger}, glaubst du das?'],
    humorous: ['{champion} guckt sehr gelassen. Zu gelassen, {challenger}?', '{challenger}, so sieht entweder Wissen aus oder sehr gutes Theater.'],
    dramatic: ['Ein gefalteter Zettel, zwei Möglichkeiten. {challenger}?'],
  },
  doubtLastCoin: { plain: ['Deine letzte Münze, {challenger}. Irrst du dich, bleibt die Show bei {champion}.', '{challenger}, du hast noch eine Münze. Ein falscher Zweifel, und es ist vorbei.'] },
  doubtMatch: { plain: ['{challenger}, wenn du glaubst, gewinnt {champion}. Dir bleibt nur der Zweifel.', 'Glauben heißt hier verlieren, {challenger}. {champion} fehlt genau dieser Punkt.'] },
  doubtAfterBluff: { plain: ['Beim letzten Zweifel war es ein Bluff. Und diesmal, {challenger}?', '{champion} wurde schon beim Bluffen erwischt. Traust du dem Zettel, {challenger}?'] },
  doubtAfterTrust: { plain: ['{n}-mal in Folge geglaubt, {challenger}. Bleibst du dabei?', '{challenger}, du hast zuletzt {n}-mal geglaubt. {champion} weiß das auch.'] },
  coinPlayed: { plain: ['{challenger} zweifelt. {champion}, dreh den Zettel um.', 'Die Münze liegt. Zettel her, {champion}.'], humorous: ['{challenger} glaubt kein Wort. {champion}, wir würden das gern sehen.'], dramatic: ['Die Münze liegt auf dem Tisch. {champion}, aufdecken.'] },
  trusted: { plain: ['Geglaubt. Punkt für {champion}.', '{challenger} lässt es durchgehen. Punkt für {champion}.'], humorous: ['Geglaubt. Ob das klug war, bleibt das Geheimnis von {champion}.', 'Punkt für {champion}. Den Zettel hätte ich zu gern gesehen.'] },
  trustedAgain: { plain: ['Zum {n}. Mal in Folge geglaubt. Punkt für {champion}.', '{challenger} glaubt weiter, {champion} punktet weiter.'] },
  hostRight: { plain: ['Kein Bluff. Punkt für {champion}, die Münze ist weg.', '{champion} wusste es. Das kostet {challenger} eine Münze.'], humorous: ['Kein Bluff, nur ein sehr verdächtiges Gesicht. Punkt für {champion}, Münze weg.'] },
  hostRightOne: { plain: ['{champion} wusste es. Jetzt hat {challenger} noch genau eine Münze.', 'Kein Bluff. Punkt für {champion}, und bei {challenger} liegt die letzte Münze.'] },
  hostRightLast: { plain: ['{champion} wusste es. Das war die letzte Münze von {challenger}.', 'Kein Bluff. Und keine Münze mehr für {challenger}.'] },
  hostWrong: { plain: ['Bluff! Kein Punkt, und {challenger} behält die Münze.', 'Gut gezweifelt, {challenger}. Kein Punkt für {champion}.'], humorous: ['Erwischt. Das Pokergesicht war besser als der Zettel, {champion}.'], dramatic: ['Bluff! {challenger} hat es gesehen.'] },
  bluffAgain: { plain: ['Wieder erwischt. {challenger} liest dich wie eine Zeitung, {champion}.', 'Der {n}. Bluff fliegt auf. Kein Punkt für {champion}.'] },
  score: { plain: ['{high} zu {low} für {leader}.', '{leader} liegt vorn, {high} zu {low}.'] },
  scoreLead: { plain: ['Führungswechsel. {leader} liegt vorn, {high} zu {low}.', '{leader} dreht das Spiel. {high} zu {low}.'] },
  scoreFar: { plain: ['{high} zu {low} für {leader}. {trailer}, jetzt wäre ein guter Moment.', '{leader} ist {gap} Punkte voraus. Aufgeholt wurde hier schon mehr.'] },
  scoreTied: { plain: ['{high} zu {high}. Alles offen.', 'Gleichstand, {high} zu {high}.'], humorous: ['{high} zu {high}. Ihr gönnt euch wirklich nichts.'] },
  scoreNone: { plain: ['Noch kein Punkt für niemanden. Weiter.', 'Es bleibt beim 0 zu 0.'] },
  matchPoint: { plain: ['{high} zu {low}. {leader} fehlt noch ein Punkt.', 'Ein Punkt noch, dann gehört die Show {leader}.'], dramatic: ['{leader} fehlt noch ein einziger Punkt.'] },
  matchBoth: { plain: ['{high} zu {high}. Euch beiden fehlt noch ein Punkt.', 'Beide brauchen noch einen Punkt. Der nächste kann es sein.'] },
  noCoins: { plain: ['{challenger} hat keine Münze mehr. Damit ist es entschieden.', 'Ohne Münze geht es für {challenger} nicht weiter.'] },
  finalClose: { plain: ['Am Ende war es ein einziger Punkt.', '{high} zu {low}. Knapper geht es nicht.'] },
  finalComeback: { plain: ['{leader} lag {gap} Punkte hinten. Und jetzt das.', '{gap} Punkte Rückstand, und trotzdem gewonnen.'] },
  winnerChampion: { plain: ['Die Show bleibt bei {champion}. Glückwunsch! Und {challenger}: Respekt.', '{champion} hat die Show verteidigt. Glückwunsch!'], humorous: ['{champion} behält die Show. {challenger}, die Revanche liegt einen Fingertipp entfernt.'] },
  winnerChallenger: { plain: ['{challenger} übernimmt die Show. Glückwunsch! Und {champion}: Respekt.', 'Die Show hat ein neues Gesicht: {challenger}. Glückwunsch!'], humorous: ['{challenger} hat sich die Show geholt. {champion}, bitte einmal den Platz räumen.'] },
  draw: { plain: ['Unentschieden. Die Show bleibt heute ohne Entscheidung.', 'Unentschieden. Das schreit nach einer Revanche.'] },
  aborted: { plain: ['Abgebrochen. Heute gewinnt niemand.', 'Dann lassen wir es für heute. Kein Ergebnis.'] },
  replacement: { plain: ['Neue Frage? Nur, wenn ihr beide wollt.', 'Ich habe noch eine andere Frage. Beide einverstanden?'] },
  exhausted: { plain: ['Meine Karten sind leer. Wie wollt ihr weitermachen?', 'Das war die letzte vorbereitete Frage. Ihr entscheidet.'] },
  test: { plain: ['Ich bin Margot. Wenn ihr mich hört, kann es losgehen.', 'Margot hier. Laut genug?'] },
} satisfies Record<string, Lines>;
export type ModEvent = keyof typeof SCRIPT;

export interface ToneContext { persona: 'adaptive' | 'professional' | 'humorous' | 'dramatic'; humor: 'low' | 'medium' | 'high'; tense: boolean }
export type Vars = Record<string, string | number>;

export class Dialogue {
  private last = new Map<ModEvent, string>();
  constructor(private random: () => number = Math.random) {}

  private tone(ctx: ToneContext): Tone {
    if (ctx.persona === 'professional') return 'plain';
    if (ctx.persona === 'dramatic') return 'dramatic';
    const funny = this.random() < { low: 0.2, medium: 0.5, high: 0.85 }[ctx.humor];
    if (ctx.persona === 'adaptive' && ctx.tense) return 'dramatic';
    return funny ? 'humorous' : 'plain';
  }

  line(event: ModEvent, vars: Vars, ctx: ToneContext): string {
    const set: Lines = SCRIPT[event];
    const previous = this.last.get(event);
    let options = (set[this.tone(ctx)] ?? set.plain).filter((l) => l !== previous);
    if (!options.length) options = set.plain.filter((l) => l !== previous);
    const text = options[Math.floor(this.random() * options.length)]!;
    this.last.set(event, text);
    return fill(text, vars);
  }
}
export function fill(text: string, vars: Vars): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => {
    if (!(k in vars)) throw new Error(`Moderation: Wert „${k}“ fehlt.`);
    return String(vars[k]);
  });
}
