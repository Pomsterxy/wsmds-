/*
 * Freigegebene Moderationstexte für Margot. Platzhalter in {} werden ausschließlich mit geprüften
 * Werten aus der Engine gefüllt. Welcher Text zu welcher Lage passt, entscheidet remarks.ts.
 *
 * Regeln für neue Sätze: Sag, was gerade passiert ist oder wer jetzt handelt. Keine Füllsätze.
 * Der Witz geht über das Spiel, nie über eine falsche Antwort.
 *
 * Namen kann die aufgenommene Stimme nicht kennen. Sie sagt stattdessen „Showmaster“ oder „Herausforderer“.
 * Der Artikel dafür steht hinter dem Doppelpunkt: {champion:der} zeigt „Mara“ und spricht „der Showmaster“.
 * Nach jeder Textänderung muss `tools/voice/build.sh` die Aufnahmen erneuern, ein Unit-Test prüft das.
 */
type Tone = 'plain' | 'humorous' | 'dramatic';
type Lines = { plain: string[]; humorous?: string[]; dramatic?: string[] };

export const SCRIPT = {
  intro: {
    plain: ['Guten Abend. Ich bin Margot. Wer heute gewinnt, bekommt die Show.', 'Willkommen im Finale. Ich bin Margot. Ich stelle die Fragen, ihr liefert die Zettel.'],
    humorous: ['Guten Abend. Ich bin Margot. Ich kenne alle Antworten, aber mich fragt ja niemand.', 'Willkommen im Finale. Ich bin Margot. Eure Pokergesichter üben wir noch.'],
    dramatic: ['Ich bin Margot. Heute entscheidet sich, wem die Show gehört.'],
  },
  roles: {
    plain: ['{champion:der} hat die Show, {challenger:der} will sie. {target} Punkte entscheiden.', '{champion:der} verteidigt, {challenger:der} greift an. Wer zuerst {target} Punkte hat, bekommt die Show.'],
    humorous: ['{champion:der} hat die Show und möchte sie behalten. {challenger:der} sieht das anders. {target} Punkte klären das.'],
  },
  roundFirst: { plain: ['Wir fangen an. {category}.', 'Erste Frage, erstes Thema: {category}.'], humorous: ['Zum Aufwärmen: {category}.'] },
  roundStart: {
    plain: ['Frage {n}. Das Thema: {category}.', '{category}. Frage {n}.', 'Nächstes Thema: {category}.'],
    humorous: ['{category}. Wer jetzt zu früh lächelt, hat schon verloren.', 'Frage {n}. {category}. Ich sehe, wer gerade innerlich jubelt.', '{category}. Wer nichts weiß, darf bluffen.'],
    dramatic: ['Frage {n}. {category}. Ein Fehler wird jetzt teuer.'],
  },
  roundMatch: { plain: ['{category}. Das könnte die letzte Frage sein.', 'Frage {n}. {category}. Danach kann Schluss sein.'], dramatic: ['{category}. Vielleicht zum letzten Mal heute.'] },
  thinkFirst: { plain: ['Schreibt verdeckt auf, was ihr wisst. Dann tippt jede Person auf ihre Seite.', 'Jetzt schreiben, und zwar verdeckt. Wer fertig ist, tippt auf die eigene Seite.'] },
  think: {
    plain: ['Schreibt eure Antwort auf.', 'Stifte raus, Zettel verdecken.', 'Jetzt seid ihr dran.'],
    humorous: ['Ein leerer Zettel sieht zugefaltet genauso gut aus.', 'Bitte leise denken. Das Gegenüber hört mit.', 'Schreibt etwas auf. Oder tut wenigstens so.'],
  },
  locked: { plain: ['Stifte weg. {challenger:der} zeigt zuerst.', 'Das gilt jetzt. {challenger:der} macht den Anfang.'], humorous: ['Stifte weg. {challenger:der} zuerst, {champion:der} schaut bitte unschuldig.'] },
  capture: { plain: ['{who}, was steht auf deinem Zettel?', '{who}, lies vor. Wort für Wort.'] },
  showSlip: { plain: ['{who}, dreh deinen Zettel um.', 'Dein Zettel, {who}.'], dramatic: ['{who}. Zettel auf den Tisch.'] },
  checking: { plain: ['Ich vergleiche.', 'Das schaue ich mir an.'] },
  compare: { plain: ['Richtig ist {solution}. Steht das bei {who:dem}?', 'Gesucht war {solution}. {who}, hast du das?'] },
  compareHost: { plain: ['Gesucht war {solution}. Und, {who}?', 'Richtig ist {solution}. Auch bei {who:dem}?'] },
  unsure: { plain: ['Das ist Auslegungssache. Entscheidet ihr, ob das gilt.', 'Hier lege ich mich nicht fest. Gilt das?'] },
  solution: { plain: ['Richtig ist {solution}.', 'Gesucht war {solution}.'] },
  chalRight: { plain: ['Stimmt. Punkt für {challenger:den}.', '{challenger:der} hat es. Ein Punkt.'], humorous: ['Stimmt. {challenger:der} tut jetzt so, als wäre das leicht gewesen.'], dramatic: ['Richtig. {challenger:der} macht Druck.'] },
  chalStreak: { plain: ['{n} richtige in Folge für {challenger:den}.', 'Schon wieder richtig. {n} am Stück, {challenger}.'] },
  chalBack: { plain: ['{challenger:der} ist wieder da. Punkt.', 'Diesmal stimmt es. Punkt für {challenger:den}.'] },
  chalWrong: { plain: ['Leider nein. Aber {champion:der} muss es auch erst mal wissen.', 'Kein Punkt für {challenger:den}. Noch ist nichts verloren.'], humorous: ['Nein. Schöne Handschrift, {challenger}, aber nein.'], dramatic: ['Nicht richtig. Jetzt musst du {champion:den} einschätzen, {challenger}.'] },
  doubt: {
    plain: ['{challenger}, sieh {champion:den} an. Wissen oder Bluff?', 'Hat {champion:der} die Antwort? Deine Entscheidung, {challenger}.', '{champion:der} sagt nichts. {challenger}, glaubst du das?'],
    humorous: ['{champion:der} guckt sehr gelassen. Zu gelassen, {challenger}?', '{challenger}, würdest du mit diesem Gesicht pokern?'],
    dramatic: ['Glauben oder anzweifeln, {challenger}?'],
  },
  doubtLastCoin: { plain: ['Deine letzte Münze, {challenger}. Irrst du dich, bleibt die Show bei {champion:dem}.', '{challenger}, du hast noch eine Münze. Ein falscher Zweifel, und es ist vorbei.'] },
  doubtMatch: { plain: ['{challenger}, wenn du glaubst, gewinnt {champion:der}. Dir bleibt nur der Zweifel.', 'Glauben heißt hier verlieren, {challenger}. {champion:dem} fehlt genau dieser Punkt.'] },
  doubtAfterBluff: { plain: ['Beim letzten Zweifel war es ein Bluff. Und diesmal, {challenger}?', '{champion:der} wurde schon beim Bluffen erwischt. Traust du dem Zettel, {challenger}?'] },
  doubtAfterTrust: { plain: ['{n}-mal in Folge geglaubt, {challenger}. Bleibst du dabei?', '{challenger}, du hast zuletzt {n}-mal geglaubt. {champion:der} weiß das auch.'] },
  coinPlayed: { plain: ['{challenger:der} zweifelt. {champion}, dreh den Zettel um.', 'Die Münze liegt. Zettel her, {champion}.'], humorous: ['{challenger:der} glaubt kein Wort. {champion}, wir würden das gern sehen.'], dramatic: ['Die Münze liegt auf dem Tisch. {champion}, aufdecken.'] },
  trusted: { plain: ['Geglaubt. Punkt für {champion:den}.', '{challenger:der} lässt es durchgehen. Punkt für {champion:den}.'], humorous: ['Geglaubt. {champion:der} verrät jetzt besser nichts.', 'Punkt für {champion:den}. Den Zettel hätte ich zu gern gesehen.'] },
  trustedAgain: { plain: ['{n}-mal in Folge geglaubt. Punkt für {champion:den}.', '{challenger:der} glaubt weiter, {champion:der} punktet weiter.'] },
  hostRight: { plain: ['Kein Bluff. Punkt für {champion:den}, die Münze ist weg.', '{champion:der} wusste es. Das kostet {challenger:den} eine Münze.'], humorous: ['Kein Bluff, nur ein sehr verdächtiges Gesicht. Punkt für {champion:den}, Münze weg.'] },
  hostRightOne: { plain: ['{champion:der} wusste es. Jetzt hat {challenger:der} noch genau eine Münze.', 'Kein Bluff. Punkt für {champion:den}, und bei {challenger:dem} liegt die letzte Münze.'] },
  hostRightLast: { plain: ['{champion:der} wusste es. Das war die letzte Münze von {challenger:dem}.', 'Kein Bluff. Und keine Münze mehr für {challenger:den}.'] },
  hostWrong: { plain: ['Bluff! Kein Punkt, und {challenger:der} behält die Münze.', 'Gut gezweifelt, {challenger}. Kein Punkt für {champion:den}.'], humorous: ['Erwischt. Das Pokergesicht war besser als der Zettel, {champion}.'], dramatic: ['Bluff! {challenger:der} hat es gesehen.'] },
  bluffAgain: { plain: ['Wieder erwischt. {challenger:der} durchschaut dich, {champion}.', 'Das war Bluff Nummer {n}. Kein Punkt für {champion:den}.'] },
  score: { plain: ['{high} zu {low} für {leader:den}.', '{leader:der} liegt vorn, {high} zu {low}.'] },
  scoreLead: { plain: ['Führungswechsel. {leader:der} liegt vorn, {high} zu {low}.', '{leader:der} dreht das Spiel. {high} zu {low}.'] },
  scoreFar: { plain: ['{high} zu {low} für {leader:den}. {trailer}, jetzt wäre ein guter Moment.', '{leader:der} ist {gap} Punkte voraus. Aufgeholt wurde hier schon mehr.'] },
  scoreTied: { plain: ['{high} zu {high}. Wieder gleich viele Punkte.', 'Gleichstand, {high} zu {high}.'], humorous: ['{high} zu {high}. Ihr gönnt euch wirklich nichts.'] },
  scoreNone: { plain: ['Noch hat niemand einen Punkt.', 'Es bleibt beim 0 zu 0.'] },
  matchPoint: { plain: ['{high} zu {low}. {leader:dem} fehlt noch ein Punkt.', 'Ein Punkt noch, dann gehört die Show {leader:dem}.'], dramatic: ['Mit dem nächsten Punkt gewinnt {leader:der}.'] },
  matchBoth: { plain: ['{high} zu {high}. Euch beiden fehlt noch ein Punkt.', 'Beide brauchen noch einen Punkt. Der nächste kann es sein.'] },
  noCoins: { plain: ['{challenger:der} hat keine Münze mehr. Damit ist es entschieden.', 'Ohne Münze geht es für {challenger:den} nicht weiter.'] },
  finalClose: { plain: ['Ein Punkt Unterschied. Das war knapp.', '{high} zu {low}. Knapper geht es nicht.'] },
  finalComeback: { plain: ['{leader:der} lag {gap} Punkte hinten und gewinnt trotzdem.', '{gap} Punkte Rückstand, und trotzdem gewonnen.'] },
  winnerChampion: { plain: ['Die Show bleibt bei {champion:dem}. Glückwunsch! Und {challenger}: Respekt.', '{champion:der} hat die Show verteidigt. Glückwunsch!'], humorous: ['{champion:der} behält die Show. {challenger}, die Taste für die Revanche ist gleich hier unten.'] },
  winnerChallenger: { plain: ['{challenger:der} übernimmt die Show. Glückwunsch! Und {champion}: Respekt.', 'Die Show gehört jetzt {challenger:dem}. Glückwunsch!'], humorous: ['{challenger:der} hat sich die Show geholt. {champion}, bitte einmal den Platz räumen.'] },
  draw: { plain: ['Unentschieden. Heute gewinnt niemand.', 'Unentschieden. Spielt ihr noch eine Runde?'] },
  aborted: { plain: ['Abgebrochen. Heute gewinnt niemand.', 'Die Partie ist abgebrochen. Sie zählt für niemanden.'] },
  replacement: { plain: ['Neue Frage? Nur, wenn ihr beide wollt.', 'Ich habe noch eine andere Frage. Beide einverstanden?'] },
  exhausted: { plain: ['Ich habe keine Fragen mehr. Wie wollt ihr weitermachen?', 'Das war die letzte vorbereitete Frage. Ihr entscheidet.'] },
  test: { plain: ['Ich bin Margot. Wenn ihr mich hört, kann es losgehen.', 'Margot hier. Laut genug?'] },
} satisfies Record<string, Lines>;
export type ModEvent = keyof typeof SCRIPT;

export interface ToneContext { persona: 'adaptive' | 'professional' | 'humorous' | 'dramatic'; humor: 'low' | 'medium' | 'high'; tense: boolean }
export type Role = 'champion' | 'challenger';
export interface Person { name: string; role: Role }
export type Vars = Record<string, string | number | Person>;
/** Ein Satz zum Lesen und seine einzelnen Teile zum Sprechen. */
export interface Said { text: string; spoken: string[] }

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

  line(event: ModEvent, vars: Vars, ctx: ToneContext): Said {
    const set: Lines = SCRIPT[event];
    const previous = this.last.get(event);
    let options = (set[this.tone(ctx)] ?? set.plain).filter((l) => l !== previous);
    if (!options.length) options = set.plain.filter((l) => l !== previous);
    const text = options[Math.floor(this.random() * options.length)]!;
    this.last.set(event, text);
    return { text: fill(text, vars), spoken: spokenParts(text, vars) };
  }
}
const slots = (text: string, vars: Vars, person: (p: Person, article?: string) => string) => text.replace(/\{(\w+)(?::(\w+))?\}/g, (_, k: string, article?: string) => {
  const v = vars[k];
  if (v === undefined) throw new Error(`Moderation: Wert „${k}“ fehlt.`);
  return typeof v === 'object' ? person(v, article) : String(v);
});
const fill = (text: string, vars: Vars) => slots(text, vars, (p) => p.name);

const NOUN: Record<Role, string> = { champion: 'Showmaster', challenger: 'Herausforderer' };
/** Zerlegt eine Vorlage in Sätze. Getrennt wird vor dem Einsetzen, damit Punkte in Lösungen nicht stören. */
export const sentences = (template: string) => (template.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => x.trim()).filter(Boolean);
export const speak = (sentence: string, vars: Vars) => {
  const s = slots(sentence, vars, (p, article) => (article ? `${article} ${NOUN[p.role]}` : NOUN[p.role])).replace(/\bvon dem\b/g, 'vom').replace(/\bbei dem\b/g, 'beim');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const spokenParts = (template: string, vars: Vars) => sentences(template).map((x) => speak(x, vars));
