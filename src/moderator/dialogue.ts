/*
 * Freigegebene Moderationstexte. Platzhalter in {} werden ausschließlich mit geprüften
 * Werten aus der Engine gefüllt. Der Moderator erfindet weder Regeln noch Ergebnisse.
 */
export type ModEvent =
  | 'intro' | 'roles' | 'rules' | 'roundStart' | 'lastRound' | 'strategy' | 'riskOn' | 'questionLead' | 'think' | 'estimateThink' | 'locked' | 'capture' | 'suspense'
  | 'unsure' | 'solution' | 'bothRight' | 'oneRight' | 'noneRight' | 'riskWon' | 'riskLost' | 'closer' | 'noDecision' | 'score' | 'scoreTied' | 'tie' | 'winner' | 'draw' | 'aborted' | 'replacement' | 'resume' | 'test';
type Tone = 'plain' | 'humorous' | 'dramatic';
type Lines = { plain: string[]; humorous?: string[]; dramatic?: string[] };

export const SCRIPT: Record<ModEvent, Lines> = {
  intro: {
    plain: ['Willkommen zum Finale, {champion} und {challenger}. Ich bin Kegel und führe euch durch das Duell.', 'Guten Abend, {champion}. Guten Abend, {challenger}. Ich bin Kegel, und das hier ist euer Finale.'],
    humorous: ['Willkommen zum Finale! Ich bin Kegel. Ich habe die größte Leuchte im Raum, aber die Antworten müsst ihr selbst wissen.'],
    dramatic: ['Das Licht ist an. {champion} gegen {challenger}. Willkommen zum Finale. Ich bin Kegel.'],
  },
  roles: {
    plain: ['{champion} verteidigt den Titel und startet mit {start} Punkten. {challenger} fordert heraus und hat {risks} Risiko-Aktionen.', '{champion} geht mit {start} Punkten Vorsprung ins Duell. {challenger} darf dafür {risks} Mal ins Risiko gehen.'],
  },
  rules: { plain: ['{rounds} Fragen. Legt Stift und Zettel bereit, und lasst niemanden abschreiben.', 'Es kommen {rounds} Fragen. Jede Antwort landet zuerst verdeckt auf eurem Zettel.'] },
  roundStart: {
    plain: ['Frage {n} von {rounds}. Das Thema: {category}.', 'Weiter mit Frage {n}. Es geht um {category}.', 'Frage {n}. Thema {category}.'],
    humorous: ['Frage {n}. {category}. Ab jetzt zählt Nachdenken als Sport.', 'Frage {n}, Thema {category}. Wer jetzt nickt, sollte es auch wissen.'],
    dramatic: ['Frage {n} von {rounds}. {category}. Es bleibt eng.', 'Frage {n}. {category}. Jetzt wird jeder Punkt wichtig.'],
  },
  lastRound: { plain: ['Das ist die letzte reguläre Frage. Thema: {category}.', 'Frage {n} von {rounds}, die letzte. Es geht um {category}.'], dramatic: ['Die letzte Frage. {category}. Danach wird abgerechnet.'] },
  strategy: {
    plain: ['{challenger}, gehst du ins Risiko?', '{challenger}, deine Entscheidung: Risiko oder sicher?'],
    humorous: ['{challenger}, mutig oder vernünftig? Beides ist erlaubt.'],
    dramatic: ['{challenger}, jetzt oder später? Du entscheidest.'],
  },
  riskOn: { plain: ['Risiko ist aktiv. Richtig bringt {challenger} {riskWin} Punkte, falsch kostet einen.', '{challenger} geht ins Risiko. {riskWin} Punkte sind drin, einer kann verloren gehen.'] },
  questionLead: { plain: ['Hier kommt die Frage.', 'Hört gut zu.', 'Die Frage lautet:'] },
  think: {
    plain: ['Notiert eure Antworten. Gebt mir Bescheid, sobald ihr fertig seid.', 'Schreibt eure Antwort verdeckt auf und bestätigt sie dann.', 'Eure Zettel, bitte. Und bestätigen nicht vergessen.'],
    humorous: ['Stift in die Hand, Pokergesicht auf. Bestätigt, wenn ihr fertig seid.'],
    dramatic: ['Jetzt gilt es. Schreibt auf, was ihr glaubt.'],
  },
  estimateThink: { plain: ['Schreibt beide eine Zahl auf. Wer näher dran ist, gewinnt.', 'Eine Zahl auf jeden Zettel. Die kleinere Abweichung entscheidet.'] },
  locked: { plain: ['Beide Antworten liegen vor. Zeit für die Auflösung.', 'Beide sind fertig. Ab jetzt wird nichts mehr geändert.', 'Die Zettel sind geschrieben. Wie wollt ihr auswerten?'] },
  capture: { plain: ['Deckt eure Zettel auf und tragt ein, was dort steht.', 'Tragt eure Antworten genau so ein, wie sie auf dem Zettel stehen.'] },
  suspense: {
    plain: ['Schauen wir mal.', 'Ich vergleiche eure Antworten.', 'Einen Moment, bitte.'],
    humorous: ['Ich tue kurz so, als müsste ich überlegen.', 'Moment, ich leuchte das aus.'],
    dramatic: ['Diese Antwort kann alles verändern.', 'Haltet kurz die Luft an.'],
  },
  unsure: { plain: ['Bei dieser Wertung brauche ich euch. Prüfen wir sie gemeinsam.', 'Hier entscheide ich nicht allein. Vergleicht eure Zettel mit der Lösung.'] },
  solution: { plain: ['Die richtige Antwort ist: {solution}.', 'Richtig ist: {solution}.', 'Die Lösung lautet: {solution}.'] },
  bothRight: { plain: ['Das wussten beide.', 'Beide liegen richtig.'], humorous: ['Beide richtig. Habt ihr abgeschrieben?'], dramatic: ['Beide richtig. Keiner gibt nach.'] },
  oneRight: { plain: ['{right} liegt richtig.', 'Diese Frage geht an {right}.', '{right} hat es gewusst.'], dramatic: ['Das war eine wichtige Antwort von {right}.'] },
  noneRight: { plain: ['Das war knifflig. Diesmal gibt es für beide keine Punkte für die Frage.', 'Diese Frage war schwer. Weiter geht es.'], humorous: ['Die Frage hat gewonnen. Kommt vor.'] },
  riskWon: { plain: ['Und das Risiko hat sich gelohnt.', 'Das Risiko geht auf.'] },
  riskLost: { plain: ['Das Risiko ging diesmal nicht auf. Es bleibt noch alles möglich.', 'Mutig war es trotzdem.'] },
  closer: { plain: ['{right} liegt näher dran.', 'Die bessere Schätzung kommt von {right}.'] },
  noDecision: { plain: ['Das bringt noch keine Entscheidung. Wir schätzen noch einmal.', 'Kein Unterschied zwischen euch. Es folgt eine weitere Schätzfrage.'] },
  score: {
    plain: ['Es steht {high} zu {low} für {leader}.', '{leader} führt mit {high} zu {low}.'],
    dramatic: ['{leader} liegt vorn, {high} zu {low}. Mehr aber auch nicht.'],
  },
  scoreTied: { plain: ['Gleichstand. {high} zu {high}.', 'Ihr liegt gleichauf mit je {high} Punkten.'] },
  tie: { plain: ['Ihr liegt gleichauf. Wir brauchen eine Entscheidung. Es folgt eine Schätzfrage.', 'Gleichstand nach allen Fragen. Jetzt entscheidet eine Schätzfrage.'] },
  winner: {
    plain: ['Damit steht das Ergebnis fest. {winner} gewinnt das Finale. Herzlichen Glückwunsch!', '{winner} gewinnt! Herzlichen Glückwunsch, und Applaus für {loser}.'],
    dramatic: ['Es ist entschieden. {winner} gewinnt dieses Finale!'],
  },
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
