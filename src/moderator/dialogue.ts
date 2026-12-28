/*
 * Freigegebene Moderationstexte. Platzhalter in {} werden ausschließlich mit geprüften
 * Werten aus der Engine gefüllt. Der Moderator erfindet weder Regeln noch Ergebnisse.
 */
export type ModEvent =
  | 'intro' | 'roles' | 'rules' | 'roundStart' | 'questionLead' | 'think' | 'locked' | 'capture' | 'suspense' | 'unsure' | 'solution' | 'chalRight' | 'chalWrong'
  | 'doubt' | 'lastCoin' | 'coinPlayed' | 'trusted' | 'hostRight' | 'hostWrong' | 'score' | 'scoreTied' | 'matchPoint' | 'winnerChampion' | 'winnerChallenger' | 'noCoins' | 'draw' | 'aborted' | 'replacement' | 'resume' | 'test';
type Tone = 'plain' | 'humorous' | 'dramatic';
type Lines = { plain: string[]; humorous?: string[]; dramatic?: string[] };

export const SCRIPT: Record<ModEvent, Lines> = {
  intro: {
    plain: ['Willkommen zum Finale, {champion} und {challenger}. Ich bin Kegel und führe euch durch das Duell.', 'Guten Abend, {champion}. Guten Abend, {challenger}. Ich bin Kegel, und das hier ist euer Finale.'],
    humorous: ['Willkommen zum Finale! Ich bin Kegel. Ich habe die größte Leuchte im Raum, aber die Antworten müsst ihr selbst wissen.'],
    dramatic: ['Das Licht ist an. {champion} gegen {challenger}. Willkommen zum Finale. Ich bin Kegel.'],
  },
  roles: {
    plain: ['{champion} ist Showmaster und verteidigt die Show. {challenger} fordert heraus und hat {coins}.', 'Für {champion} steht die Show auf dem Spiel. {challenger} will sie haben und bringt {coins} mit.'],
  },
  rules: { plain: ['Wer zuerst {target} Punkte hat, gewinnt. Legt Stift und Zettel bereit, und lasst niemanden spicken.', '{target} Punkte braucht ihr zum Sieg. Eure Antworten schreibt ihr verdeckt auf.'] },
  roundStart: {
    plain: ['Frage {n}. Das Thema: {category}.', 'Weiter mit Frage {n}. Es geht um {category}.', 'Frage {n}. Thema {category}.'],
    humorous: ['Frage {n}. {category}. Ab jetzt zählt Nachdenken als Sport.', 'Frage {n}, Thema {category}. Wer jetzt nickt, sollte es auch wissen.'],
    dramatic: ['Frage {n}. {category}. Es bleibt eng.', 'Frage {n}. {category}. Jetzt wird jeder Punkt wichtig.'],
  },
  questionLead: { plain: ['Hier kommt die Frage.', 'Hört gut zu.', 'Die Frage lautet:'] },
  think: {
    plain: ['Notiert eure Antworten. Gebt mir Bescheid, sobald ihr fertig seid.', 'Schreibt eure Antwort verdeckt auf und bestätigt sie dann.', 'Eure Zettel, bitte. Und bestätigen nicht vergessen.'],
    humorous: ['Stift in die Hand, Pokergesicht auf. Bestätigt, wenn ihr fertig seid.'],
    dramatic: ['Jetzt gilt es. Schreibt auf, was ihr glaubt.'],
  },
  locked: { plain: ['Beide Antworten stehen. {champion}, dein Zettel bleibt verdeckt. {challenger} ist zuerst dran.', 'Ab jetzt wird nichts mehr geändert. Wir beginnen mit {challenger}. {champion} zeigt noch nichts.'] },
  capture: { plain: ['{who}, dreh deinen Zettel um. Tragt genau das ein, was dort steht.', '{who}, zeig uns deinen Zettel.'] },
  suspense: {
    plain: ['Schauen wir mal.', 'Ich prüfe die Antwort.', 'Einen Moment, bitte.'],
    humorous: ['Ich tue kurz so, als müsste ich überlegen.', 'Moment, ich leuchte das aus.'],
    dramatic: ['Diese Antwort kann alles verändern.', 'Haltet kurz die Luft an.'],
  },
  unsure: { plain: ['Bei dieser Wertung brauche ich euch. Prüfen wir sie gemeinsam.', 'Hier entscheide ich nicht allein. Vergleicht den Zettel mit der Lösung.'] },
  solution: { plain: ['Die richtige Antwort ist: {solution}.', 'Richtig ist: {solution}.', 'Die Lösung lautet: {solution}.'] },
  chalRight: { plain: ['{challenger} liegt richtig und holt den Punkt.', 'Das stimmt. Ein Punkt für {challenger}.'], dramatic: ['Richtig! Dieser Punkt geht an {challenger}.'] },
  chalWrong: { plain: ['Das war es leider nicht. Kein Punkt für {challenger}.', '{challenger} geht diesmal leer aus.'], humorous: ['Knapp daneben ist auch vorbei. Kein Punkt für {challenger}.'] },
  doubt: {
    plain: ['{challenger}, wusste {champion} die Antwort?', 'Jetzt zu {champion}. {challenger}, glaubst du an eine richtige Antwort?', '{challenger}, schau {champion} genau an. Glauben oder anzweifeln?'],
    humorous: ['{challenger}, ist das ein Siegerlächeln oder pure Verzweiflung? Du entscheidest.'],
    dramatic: ['Der Zettel von {champion} liegt verdeckt. {challenger}, was glaubst du?'],
  },
  lastCoin: { plain: ['Vorsicht, {challenger}. Das ist deine letzte Münze. Ist sie weg, gewinnt {champion}.', 'Eine Münze hast du noch, {challenger}. Verlierst du sie, bleibt die Show bei {champion}.'] },
  coinPlayed: { plain: ['{challenger} setzt eine Münze. {champion}, dreh deinen Zettel um.', 'Zweifel! Die Münze liegt auf dem Tisch. {champion}, wir wollen den Zettel sehen.'] },
  trusted: { plain: ['{challenger} glaubt es. Ein Punkt für {champion}, der Zettel bleibt verdeckt.', 'Geglaubt. {champion} bekommt den Punkt, ganz gleich, was auf dem Zettel steht.'] },
  hostRight: { plain: ['{champion} wusste es. Punkt für {champion}, und die Münze ist weg.', 'Die Antwort stimmt. {challenger} verliert die Münze, {champion} bekommt den Punkt.'], dramatic: ['Richtig! Dieser Zweifel kostet {challenger} eine Münze.'] },
  hostWrong: { plain: ['Erwischt! Kein Punkt für {champion}, und {challenger} behält die Münze.', 'Falsch. {challenger} hat richtig gezweifelt und behält die Münze.'], humorous: ['Ertappt! Das war geblufft. Die Münze bleibt bei {challenger}.'] },
  score: {
    plain: ['Es steht {high} zu {low} für {leader}.', '{leader} führt mit {high} zu {low}.'],
    dramatic: ['{leader} liegt vorn, {high} zu {low}. Mehr aber auch nicht.'],
  },
  scoreTied: { plain: ['Gleichstand. {high} zu {high}.', 'Ihr liegt gleichauf, {high} zu {high}.'] },
  matchPoint: { plain: ['Ein Punkt fehlt noch. Die nächste Frage kann alles entscheiden.', 'Jetzt kann es ganz schnell gehen. Es fehlt nur noch ein Punkt.'] },
  winnerChampion: {
    plain: ['Es bleibt dabei: {champion} behält die Show. Herzlichen Glückwunsch, und Applaus für {challenger}.', '{champion} gewinnt und verteidigt die Show. Herzlichen Glückwunsch!'],
    dramatic: ['Es ist entschieden. Die Show bleibt bei {champion}!'],
  },
  winnerChallenger: {
    plain: ['{challenger} gewinnt! Die Show hat ab sofort einen neuen Showmaster. Applaus auch für {champion}.', 'Geschafft! {challenger} übernimmt die Show. Herzlichen Glückwunsch!'],
    dramatic: ['Es ist entschieden. {challenger} übernimmt die Show!'],
  },
  noCoins: { plain: ['{challenger} hat keine Münze mehr. Damit ist das Finale entschieden.', 'Die letzte Münze ist weg, {challenger}. Das war es.'] },
  draw: { plain: ['Dieses Finale endet unentschieden. Applaus für euch beide.', 'Kein Sieger, keine Niederlage. Ihr trennt euch unentschieden.'] },
  aborted: { plain: ['Das Finale wurde abgebrochen. Es gibt keinen Sieger.', 'Hier endet die Partie ohne Ergebnis.'] },
  replacement: { plain: ['Eine Ersatzfrage gibt es nur, wenn ihr beide zustimmt.', 'Seid ihr euch einig? Dann stelle ich eine neue Frage.'] },
  resume: { plain: ['Weiter geht es.', 'Da sind wir wieder.'] },
  test: { plain: ['Hallo, ich bin Kegel. So klinge ich im Finale.', 'Test, Test. Könnt ihr mich gut hören?'] },
};

export interface ToneContext { persona: 'adaptive' | 'professional' | 'humorous' | 'dramatic'; humor: 'low' | 'medium' | 'high'; tense: boolean }
export type Vars = Record<string, string | number>;

export class Dialogue {
  private last = new Map<ModEvent, string>();
  constructor(private random: () => number = Math.random) {}

  private tone(ctx: ToneContext): Tone {
    const funny = this.random() < { low: 0.25, medium: 0.5, high: 0.85 }[ctx.humor];
    if (ctx.persona === 'professional') return 'plain';
    if (ctx.persona === 'dramatic') return 'dramatic';
    if (ctx.persona === 'humorous') return funny ? 'humorous' : 'plain';
    return ctx.tense ? 'dramatic' : funny && this.random() < 0.4 ? 'humorous' : 'plain';
  }

  line(event: ModEvent, vars: Vars, ctx: ToneContext): string {
    const set = SCRIPT[event];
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
