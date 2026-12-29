import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Avatar, type AvatarMood } from '../components/Avatar';
import { Confetti } from '../components/Confetti';
import { Icon } from '../components/Icon';
import { Host } from '../components/Host';
import { TopicArt } from '../components/TopicArt';
import { ScoreLine } from '../components/ScoreLine';
import { Button, Dialog, IconButton } from '../components/ui';
import { buzz, useAwake } from '../device';
import { canReplace, determineOutcome, lastDelta, liveScores, other, PLAYER_IDS, playerWithRole, winsAtOnce, type Action, type PlayerId, type RoundResult, type Session } from '../game/engine';
import { dictate, dictationSupported } from '../moderator/dictation';
import { DIFFICULTY_LABEL, type Question } from '../questions/types';
import { stepToken, store, useApp, useSpeech } from '../store';
import { formatAnswer } from '../utils/format';
import { SettingsPanel } from './SettingsScreen';
import { coinText, deltaText, lookFor, moodFor, phaseTitle, useDirector } from './useDirector';

type Send = (a: Action) => void;
type Pair<T> = Record<PlayerId, T>;

export function GameScreen({ onLeave, onRematch }: { onLeave: () => void; onRematch: (s: Session) => void }) {
  const { session, lockLost } = useApp();
  if (!session) return null;
  return <Stage session={session} lockLost={lockLost} onLeave={onLeave} onRematch={onRematch} />;
}

function Stage({ session: s, lockLost, onLeave, onRematch }: { session: Session; lockLost: boolean; onLeave: () => void; onRematch: (s: Session) => void }) {
  const { settings, save } = useApp();
  const speech = useSpeech();
  const [dialog, setDialog] = useState<null | 'settings' | 'abort' | 'correct'>(null);
  useDirector(s, lockLost);
  const token = stepToken(s);
  const send: Send = (a) => { store.audio.unlock(); store.dispatch(a, token); };
  const over = s.phase === 'FINISH' || s.phase === 'ABORTED';
  const main = useRef<HTMLElement>(null);
  useAwake(!over && !s.paused && !lockLost);

  // Tab im Hintergrund oder Sperrbildschirm: Partie anhalten.
  useEffect(() => {
    const hide = () => { if (document.hidden) { if (over) store.quiet(); else store.pause(); } };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [over]);
  // Fokus bei jedem Schritt an den Anfang der neuen Szene setzen, damit Tastatur und Screenreader folgen.
  useEffect(() => { main.current?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [token]);

  const turn = whoseTurn(s);
  const big = s.phase === 'INTRO' || over;
  const bubble = speech.line?.kind === 'question' ? null : speech.line?.text;
  return (
    <div className="stage" data-phase={s.phase} data-turn={turn ? 'one' : 'both'} data-big={big} style={{ '--p1': s.players.p1.color, '--p2': s.players.p2.color, '--turn': turn ? s.players[turn].color : undefined } as CSSProperties}>
      <header className="topbar">
        <strong>{s.round ? `Frage ${s.round.number}` : 'Finale'}</strong>
        {!over && <IconButton label="Pause" icon="pause" onClick={() => store.pause()} />}
      </header>

      {PLAYER_IDS.map((id) => <PlayerPanel key={id} s={s} id={id} lit={turn === id} />)}

      <section className="host" aria-label="Moderation">
        <Host mood={moodFor(s)} look={lookFor(turn)} speaking={speech.speaking} />
        <p className="bubble" role="status">{bubble ?? (speech.line && speech.speaking ? <span className="wave" aria-hidden="true"><i /><i /><i /><i /><i /></span> : '')}</p>
        <IconButton label={settings.soundOn || settings.speechOn ? 'Ton ausschalten' : 'Ton einschalten'} icon={settings.soundOn || settings.speechOn ? 'sound' : 'mute'} onClick={() => { const on = !(settings.soundOn || settings.speechOn); store.setSettings({ soundOn: on, speechOn: on }); if (!on) window.speechSynthesis?.cancel(); }} />
        {save === 'unavailable' && <span className="save-warn" role="status">Speicherung nicht verfügbar</span>}
      </section>

      <main className="scene" ref={main} aria-label={phaseTitle(s)}>
        <div className="step" key={token}><Scene s={s} send={send} onCorrect={() => setDialog('correct')} onLeave={onLeave} onRematch={() => onRematch(s)} /></div>
      </main>

      {s.phase === 'FINISH' && s.outcome?.winner && <Confetti colors={['#ffd166', '#ef7b6c', '#7fd1b0', s.players[s.outcome.winner].color, '#5a63b8']} amount={confettiAmount()} />}

      {lockLost ? (
        <Dialog title="In einem anderen Tab geöffnet" onClose={onLeave} closable={false}>
          <p>Diese Partie läuft jetzt in einem anderen Tab. Hier wird nichts mehr verändert.</p>
          <div className="actions"><Button onClick={onLeave}>Zum Start</Button><Button kind="primary" onClick={() => void store.resume(true)}>Hier weiterspielen</Button></div>
        </Dialog>
      ) : s.paused && dialog === null ? (
        <Dialog title={s.paused === 'resume' ? 'Weiter an dieser Stelle?' : 'Pause'} onClose={() => send({ type: 'RESUME' })} closable={false}>
          <PauseInfo s={s} />
          <div className="stack">
            <Button kind="primary" icon="play" onClick={() => send({ type: 'RESUME' })}>Weiterspielen</Button>
            <Button onClick={() => setDialog('settings')}>Einstellungen</Button>
            <Button onClick={onLeave}>Zum Start, Partie bleibt gespeichert</Button>
            <Button kind="quiet" onClick={() => setDialog('abort')}>Partie abbrechen</Button>
          </div>
        </Dialog>
      ) : null}
      {dialog === 'settings' && <Dialog title="Einstellungen" wide onClose={() => setDialog(null)}><SettingsPanel inGame /></Dialog>}
      {dialog === 'abort' && (
        <Dialog title="Partie abbrechen?" onClose={() => setDialog(null)}>
          <p>Bei einem Abbruch gibt es keinen Sieger. Die Partie lässt sich danach nicht fortsetzen. Brecht nur ab, wenn ihr euch einig seid.</p>
          <div className="actions"><Button onClick={() => setDialog(null)}>Zurück zur Pause</Button><Button kind="danger" onClick={() => { setDialog(null); store.dispatch({ type: 'ABORT' }); }}>Partie abbrechen</Button></div>
        </Dialog>
      )}
      {dialog === 'correct' && <CorrectDialog s={s} onClose={() => setDialog(null)} send={send} />}
    </div>
  );
}
const colors = (c: string) => ({ '--c': c }) as CSSProperties;
/** Wem die Bühne gerade gehört. Danach richtet sich ihre Farbe. */
function whoseTurn(s: Session): PlayerId | null {
  if (s.phase === 'FINISH') return s.outcome?.winner ?? null;
  if (s.phase === 'DOUBT') return playerWithRole(s, 'challenger');
  return s.round && ['CAPTURE', 'EVALUATE', 'CONFIRM', 'REVEAL', 'QUESTION_REPLACEMENT'].includes(s.phase) ? playerWithRole(s, s.round.turn) : null;
}
function confettiAmount() {
  const m = document.documentElement.dataset.motion;
  return m === 'none' || m === 'subtle' ? 0 : m === 'spectacular' ? 260 : 130;
}

function PauseInfo({ s }: { s: Session }) {
  const { save } = useApp();
  return (
    <>
      <ScoreLine s={s} scores={liveScores(s)} note={s.round ? `Frage ${s.round.number}` : 'vor der ersten Frage'} />
      <p>{s.players[playerWithRole(s, 'challenger')].name} hat noch {coinText(s.coins)}.</p>
      {s.phase === 'THINKING' && s.round?.remainingMs != null && <p>Restliche Bedenkzeit: {Math.ceil(s.round.remainingMs / 1000)} Sekunden. Die Uhr steht.</p>}
      <p className="muted">{save === 'saved' ? 'Lokal gesichert.' : save === 'pending' ? 'Speicherung ausstehend …' : 'Speicherung nicht verfügbar. Lass diesen Tab offen.'}</p>
    </>
  );
}

function PlayerPanel({ s, id, lit }: { s: Session; id: PlayerId; lit: boolean }) {
  const p = s.players[id];
  const r = s.round;
  const shown = s.phase === 'REVEAL' && r && playerWithRole(s, r.turn) === id ? r.results[id] : null;
  const points = liveScores(s)[id];
  const mood: AvatarMood = s.phase === 'FINISH' ? (s.outcome?.winner === id ? 'cheer' : s.outcome?.winner ? 'sad' : 'happy') : shown === true ? 'happy' : shown === false ? 'sad' : s.phase === 'THINKING' && !r?.ready[id] ? 'focus' : 'neutral';
  const noted = s.phase === 'THINKING' && r?.ready[id];
  const summary = s.phase === 'ROUND_SUMMARY';
  return (
    <section className={`player player-${id}`} style={colors(p.color)} data-lit={lit} aria-label={p.name}>
      <Avatar id={p.avatar} color={p.color} mood={mood} />
      <div className="player-text">
        <h2>{p.name}</h2>
        <p className="role"><Icon name={p.role === 'champion' ? 'crown' : 'bolt'} size={18} />{p.role === 'champion' ? 'Showmaster' : 'Herausforderer'}</p>
        {p.role === 'challenger' && <Coins s={s} />}
      </div>
      <p className="score"><span className="sr">Punkte: </span><b key={points}>{points}</b>{summary && <em>{deltaText(s, id)}</em>}</p>
      <p className="pips" aria-hidden="true">{Array.from({ length: s.rules.targetPoints }, (_, i) => <i key={i} data-on={i < points} />)}</p>
      {noted && <p className="noted"><Icon name="check" size={18} /><span className="sr">Notiert</span></p>}
    </section>
  );
}

function Coins({ s }: { s: Session }) {
  return <p className="coins" role="img" aria-label={`${s.coins} von ${s.rules.coins} Münzen übrig`}>{Array.from({ length: s.rules.coins }, (_, i) => <i key={i} data-spent={i >= s.coins} />)}</p>;
}

function Scene({ s, send, onCorrect, onLeave, onRematch }: { s: Session; send: Send; onCorrect: () => void; onLeave: () => void; onRematch: () => void }) {
  const r = s.round;
  const speech = useSpeech();
  const nm = (id: PlayerId) => s.players[id].name;
  const chal = playerWithRole(s, 'challenger'), champ = other(chal);
  switch (s.phase) {
    case 'INTRO':
      return <Panel title={`${nm(playerWithRole(s, 'champion'))} gegen ${nm(chal)}`} sub={`${nm(champ)} verteidigt die Show. ${nm(chal)} will sie haben und bringt ${coinText(s.rules.coins)} mit.`} actions={<Button kind="primary" onClick={() => send({ type: 'BEGIN' })}>{speech.speaking ? 'Überspringen und starten' : 'Erste Frage'}</Button>}><Versus s={s} /></Panel>;
    case 'ROUND_PREPARE':
      return (
        <div className="panel topic">
          <div className="panel-body"><div className="card card-back"><TopicArt topic={r!.question.category} /><h1 data-focus tabIndex={-1}>{r!.question.category}</h1><p>Schwierigkeit {DIFFICULTY_LABEL[r!.question.difficulty]}</p></div></div>
          <div className="actions"><Button kind="primary" onClick={() => send({ type: 'ROUND_READY' })}>Weiter</Button></div>
        </div>
      );
    case 'QUESTION_PRESENT':
      return <QuestionView q={r!.question} actions={<Button kind="primary" onClick={() => send({ type: 'QUESTION_READ' })}>{speech.speaking ? 'Vorlesen überspringen' : 'Bedenkzeit starten'}</Button>} />;
    case 'THINKING': return <Thinking s={s} send={send} />;
    case 'ANSWERS_LOCKED':
      return (
        <Panel title="Beide Antworten stehen" sub={`${nm(chal)} wird zuerst geprüft. ${nm(champ)}, dein Zettel bleibt verdeckt.`}
          actions={<><Button kind="quiet" onClick={() => send({ type: 'CHOOSE_MODE', mode: 'capture' })}>Antwort eintragen</Button><Button kind="primary" onClick={() => send({ type: 'CHOOSE_MODE', mode: 'quick' })}>Auflösen</Button></>}>
          <div className="two-slips" aria-hidden="true">{PLAYER_IDS.map((id) => <Sealed key={id} s={s} id={id} />)}</div>
          <p className="muted">„Auflösen“: Ihr vergleicht selbst. „Antwort eintragen“: Margot prüft.</p>
        </Panel>
      );
    case 'CAPTURE': return <Capture key={r!.turn} s={s} send={send} />;
    case 'EVALUATE': return <Panel title={r!.turn === 'champion' ? `${nm(champ)}, dreh deinen Zettel um` : `Liegt ${nm(chal)} richtig?`} className="suspense" actions={<Button onClick={() => send({ type: 'EVALUATION_SHOWN' })}>Sofort auflösen</Button>}><Sealed s={s} id={playerWithRole(s, r!.turn)} shaking /></Panel>;
    case 'CONFIRM': return <Confirm key={r!.turn} s={s} send={send} />;
    case 'QUESTION_REPLACEMENT': return <Replacement s={s} send={send} />;
    case 'REVEAL': return <Reveal s={s} send={send} />;
    case 'DOUBT': return <Doubt s={s} send={send} />;
    case 'ROUND_SUMMARY': return <Summary s={s} send={send} onCorrect={onCorrect} />;
    case 'QUESTIONS_EXHAUSTED': return <Exhausted send={send} />;
    case 'FINISH': case 'ABORTED': return <Finish s={s} onLeave={onLeave} onRematch={onRematch} />;
  }
}

/** Gefalteter Zettel. Was darauf steht, weiß nur, wer ihn geschrieben hat. */
function Sealed({ s, id, shaking = false }: { s: Session; id: PlayerId; shaking?: boolean }) {
  const p = s.players[id];
  return <div className="sealed-slip" data-shaking={shaking} style={{ '--c': p.color } as CSSProperties} aria-hidden="true"><Avatar id={p.avatar} color={p.color} mood={shaking ? 'focus' : 'neutral'} /><i>?</i></div>;
}
/** Beide Wege bis zum Zielpunkt. Die Figuren rücken vom alten auf den neuen Stand vor. */
function Race({ s }: { s: Session }) {
  const d = lastDelta(s), max = s.rules.targetPoints;
  return (
    <div className="race" aria-hidden="true">{PLAYER_IDS.map((id) => (
      <div key={id} style={{ '--c': s.players[id].color, '--to': s.scores[id] / max, '--from': (s.scores[id] - d[id]) / max } as CSSProperties}>
        {Array.from({ length: max }, (_, i) => <i key={i} data-on={i < s.scores[id]}>{i + 1}</i>)}
        <span><Avatar id={s.players[id].avatar} color={s.players[id].color} mood={d[id] > 0 ? 'happy' : 'neutral'} /></span>
      </div>
    ))}</div>
  );
}

/** Vorstellung auf schmalen Bildschirmen. Auf breiten stehen beide ohnehin groß an ihren Pulten. */
function Versus({ s }: { s: Session }) {
  return <div className="versus" aria-hidden="true">{PLAYER_IDS.map((id) => <div key={id} style={{ '--c': s.players[id].color } as CSSProperties}><Avatar id={s.players[id].avatar} color={s.players[id].color} mood={s.players[id].role === 'champion' ? 'happy' : 'focus'} /></div>)}</div>;
}
function Panel({ title, sub, children, actions, className = '' }: { title: string; sub?: string; children?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={`panel ${className}`}>
      <div className="panel-body"><h1 data-focus tabIndex={-1}>{title}</h1>{sub && <p className="sub">{sub}</p>}{children}</div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}
function Options({ q }: { q: Question }) {
  if (!q.options) return null;
  return <ol className="options">{q.options.map((o, i) => <li key={o.id}><b>{'ABCDEF'[i]}</b><span>{o.text}</span></li>)}</ol>;
}
/** Margots Moderationskarte: Die Rückseite zeigt das Thema, hier liegt die Vorderseite mit der Frage. */
function QuestionView({ q, actions, tool, children }: { q: Question; actions?: ReactNode; tool?: ReactNode; children?: ReactNode }) {
  return (
    <div className="panel question">
      <div className="panel-body">
        <div className="card">
          <div className="card-head"><TopicArt topic={q.category} /><b>{q.category}</b>{tool}</div>
          <div className="card-text">
            <h1 data-focus tabIndex={-1} data-long={q.prompt.length > 80}>{q.prompt}</h1>
            {q.unit && <p className="sub">Antwort in {q.unit}</p>}
            {children}
          </div>
          <Options q={q} />
        </div>
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}

function Thinking({ s, send }: { s: Session; send: Send }) {
  const r = s.round!;
  const again = () => { const { settings: x } = store.state; void store.speech.run([{ text: r.question.prompt, kind: 'question' }], { enabled: x.speechOn, rate: x.rate, volume: x.speechVolume, voiceURI: x.voiceURI }); };
  return (
    <QuestionView q={r.question} tool={<IconButton label="Noch einmal vorlesen" icon="replay" onClick={again} />} actions={<>
      {r.remainingMs !== null && <Timer s={s} send={send} />}
      <div className="ready-grid">
        {PLAYER_IDS.map((id) => (
          <button key={id} type="button" className="ready-main" style={colors(s.players[id].color)} data-done={r.ready[id]} aria-pressed={r.ready[id]} onClick={() => { store.audio.play('ready'); send({ type: 'MARK_READY', player: id }); }}>
            <Icon name={r.ready[id] ? 'check' : 'pen'} size={26} /><span><b>{s.players[id].name}</b>{r.ready[id] ? 'ist fertig' : 'Antwort notiert'}</span>
          </button>
        ))}
      </div></>}>
      {r.number === 1 && <p className="muted">Keine Ahnung? Leeren Zettel falten, bestätigen, nichts anmerken lassen.</p>}
    </QuestionView>
  );
}

function Timer({ s, send }: { s: Session; send: Send }) {
  const r = s.round!;
  const [left, setLeft] = useState(r.remainingMs!);
  const running = s.paused === null && r.remainingMs! > 0;
  useEffect(() => {
    setLeft(r.remainingMs!);
    if (!running) return;
    const end = performance.now() + r.remainingMs!;
    const now = () => Math.max(0, end - performance.now());
    store.timerProbe = now;
    let lastSync = r.remainingMs!, lastTick = Math.ceil(r.remainingMs! / 1000);
    const t = setInterval(() => {
      const x = now(); setLeft(x);
      const sec = Math.ceil(x / 1000);
      if (sec !== lastTick) { lastTick = sec; if (sec <= 5 && sec > 0) { store.audio.play('tick'); buzz(store.state.settings.haptics, 10); } }
      if (x === 0 || lastSync - x >= 5000) { lastSync = x; store.dispatch({ type: 'SYNC_TIMER', remainingMs: x }); }
    }, 200);
    return () => { clearInterval(t); store.timerProbe = null; };
  }, [r.remainingMs, running, r.key]);
  const total = Math.max(s.thinkingSeconds! * 1000, r.remainingMs!);
  if (r.remainingMs === 0) {
    const open = PLAYER_IDS.filter((id) => !r.ready[id]).map((id) => s.players[id].name);
    return (
      <div className="time-up" role="alert"><p><b>Die Bedenkzeit ist um.</b> {open.join(' und ')} {open.length > 1 ? 'haben' : 'hat'} noch nicht bestätigt. Bestätigt jetzt, verlängert, oder beendet die Abgabe.</p>
        <div className="actions"><Button onClick={() => send({ type: 'EXTEND_TIME', ms: 15000 })}>15 Sekunden mehr</Button><Button onClick={() => send({ type: 'TIME_UP_LOCK' })}>Abgabe beenden</Button></div></div>
    );
  }
  const sec = Math.ceil(left / 1000);
  return <div className="timer" role="timer" aria-label={`Noch ${sec} Sekunden`} data-low={sec <= 5}><span style={{ transform: `scaleX(${left / total})` }} /><b>{sec} s</b></div>;
}

function Capture({ s, send }: { s: Session; send: Send }) {
  const r = s.round!, q = r.question;
  const { settings } = useApp();
  const id = playerWithRole(s, r.turn);
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [hearing, setHearing] = useState(false);
  const rec = useRef<ReturnType<typeof dictate> | null>(null);
  useEffect(() => () => rec.current?.abort(), []);
  const listen = () => {
    if (hearing) { rec.current?.stop(); return; }
    setNote(''); setHearing(true); store.quiet();
    rec.current = dictate({ text: setValue, error: setNote, end: () => setHearing(false) });
  };
  return (
    <form className="panel capture" style={{ '--c': s.players[id].color } as CSSProperties} onSubmit={(e) => { e.preventDefault(); if (value.trim()) send({ type: 'SUBMIT_ANSWER', answer: value }); }}>
      <div className="panel-body">
        <p className="sub">{q.prompt}</p>
        <h1 data-focus tabIndex={-1}>Was steht auf dem Zettel von {s.players[id].name}?</h1>
        {r.turn === 'challenger' && <p className="sealed"><Icon name="mute" size={18} />{s.players[other(id)].name}, dein Zettel bleibt verdeckt.</p>}
        {q.type === 'multipleChoice' ? (
          <div className="options pick" role="radiogroup" aria-label="Notierte Option">
            {q.options!.map((o, i) => <label key={o.id} data-on={value === o.id}><input type="radio" name="pick" checked={value === o.id} onChange={() => setValue(o.id)} /><b>{'ABCDEF'[i]}</b><span>{o.text}</span></label>)}
          </div>
        ) : (
          <div className="answer-field">
            <label htmlFor="answer">Antwort{q.unit ? ` in ${q.unit}` : ''}</label>
            <input id="answer" value={value} inputMode={q.type === 'number' ? 'decimal' : 'text'} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={200} enterKeyHint="done" onChange={(e) => setValue(e.target.value)} />
            {settings.dictation && dictationSupported() && <button type="button" className="icon-btn mic" data-on={hearing} aria-pressed={hearing} aria-label={hearing ? 'Aufnahme beenden' : 'Antwort einsprechen'} onClick={listen}><Icon name="mic" /></button>}
          </div>
        )}
        <p className="field-note" role="status">{hearing ? 'Ich höre zu. Sprich die Antwort ein.' : note}</p>
      </div>
      <div className="actions">
        <Button kind="quiet" onClick={() => send({ type: 'SUBMIT_ANSWER', answer: null })}>Zettel ist leer</Button>
        <Button kind="primary" type="submit" disabled={!value.trim() || hearing}>Auswerten</Button>
      </div>
    </form>
  );
}

const letter = (q: Question, id: string | undefined) => { const i = q.options?.findIndex((o) => o.id === id) ?? -1; return i < 0 ? '' : `${'ABCDEF'[i]}: `; };
const shownAnswer = (q: Question, a: string | null) => (a === null ? 'Keine Antwort' : letter(q, a) + (q.options?.find((o) => o.id === a)?.text ?? a));

function Solution({ q, stamp }: { q: Question; stamp?: boolean }) {
  return (
    <div className="solution"><p>{q.prompt}</p>
      <div className="slip"><small>Lösung</small><h1 data-focus tabIndex={-1}>{letter(q, q.acceptedOptionIds?.[0])}{formatAnswer(q)}</h1>
        {stamp !== undefined && <b className="stamp" data-good={stamp} aria-hidden="true"><Icon name={stamp ? 'check' : 'close'} size={34} /></b>}</div>
    </div>
  );
}
function Segments({ s, id, legend, note, value, options, onChange }: { s: Session; id: PlayerId; legend: string; note?: string; value: boolean | null; options: readonly [string, string]; onChange: (v: boolean) => void }) {
  return (
    <fieldset style={{ '--c': s.players[id].color } as CSSProperties}>
      <legend>{legend}</legend>
      {note && <p>{note}</p>}
      <div className="segments">
        {([[true, options[0]], [false, options[1]]] as const).map(([v, t]) => <label key={t}><input type="radio" name={legend} checked={value === v} onChange={() => onChange(v)} /><span>{t}</span></label>)}
      </div>
    </fieldset>
  );
}
const RIGHT_WRONG = ['Richtig', 'Falsch'] as const;
/** Ein Tipp genügt: Danach folgt die Auflösung, dort lässt sich die Wertung noch ändern. */
function Confirm({ s, send }: { s: Session; send: Send }) {
  const r = s.round!, id = playerWithRole(s, r.turn), name = s.players[id].name;
  const decide = (correct: boolean) => send({ type: 'CONFIRM_RESULT', correct });
  return (
    <div className="panel confirm">
      <div className="panel-body">
        <Solution q={r.question} />
        {r.question.acceptedVariants.length > 0 && r.question.type === 'text' && <p className="muted">Gilt auch: {r.question.acceptedVariants.slice(0, 5).join(', ')}</p>}
        {r.mode === 'capture' && <p>{name} schrieb „{shownAnswer(r.question, r.answers[id])}“. {r.evaluation!.reason}</p>}
        <h2>Steht das auf dem Zettel von {name}?</h2>
        <div className="inline">
          {canReplace(s) && <Button kind="quiet" onClick={() => send({ type: 'REQUEST_REPLACEMENT' })}>Wir werden uns nicht einig</Button>}
          {r.mode === 'capture' && <Button kind="quiet" onClick={() => send({ type: 'EDIT_ANSWER' })}>Eingabe ändern</Button>}
        </div>
      </div>
      <div className="actions duo">
        <button type="button" className="pick-big" data-kind="wrong" onClick={() => decide(false)}><Icon name="close" size={30} /><b>Falsch</b></button>
        <button type="button" className="pick-big" data-kind="right" onClick={() => decide(true)}><Icon name="check" size={30} /><b>Richtig</b></button>
      </div>
    </div>
  );
}
function Doubt({ s, send }: { s: Session; send: Send }) {
  const r = s.round!, chal = playerWithRole(s, 'challenger'), champ = other(chal);
  const a = s.players[chal].name, b = s.players[champ].name;
  const atStake = s.scores[champ] + s.rules.pointsPerRound >= s.rules.targetPoints;
  return (
    <div className="panel doubt">
      <div className="panel-body">
        <h1 data-focus tabIndex={-1}>{r.results[chal] ? `Wusste ${b} das auch?` : `Wusste ${b} es besser?`}</h1>
        <Sealed s={s} id={champ} />
        <p className="sub">{a}, du entscheidest. Die Lösung war „{r.question.unit ? formatAnswer(r.question).replace(/ /g, '\u00a0') : formatAnswer(r.question)}“.</p>
      </div>
      <div className="actions duo">
        <button type="button" className="pick-big" data-kind="trust" onClick={() => send({ type: 'DECIDE', doubt: false })}><b>Glauben</b><span>{atStake ? `${b} bekommt den Punkt und gewinnt.` : `Punkt für ${b}, der Zettel bleibt zu.`}</span></button>
        <button type="button" className="pick-big" data-kind="doubt" onClick={() => send({ type: 'DECIDE', doubt: true })}><i className="coin" aria-hidden="true" /><b>Anzweifeln</b><span>{s.coins === 1 ? `Letzte Münze! Liegt ${b} richtig, ist alles verloren.` : `Kostet eine Münze, falls ${b} richtig liegt.`}</span></button>
      </div>
    </div>
  );
}
function Agree({ s, value, onChange, text }: { s: Session; value: Pair<boolean>; onChange: (v: Pair<boolean>) => void; text: string }) {
  return <div className="agree">{PLAYER_IDS.map((id) => <label key={id}><input type="checkbox" checked={value[id]} onChange={(e) => onChange({ ...value, [id]: e.target.checked })} /><span>{s.players[id].name} {text}</span></label>)}</div>;
}
function Replacement({ s, send }: { s: Session; send: Send }) {
  const [a, setA] = useState<Pair<boolean>>({ p1: false, p2: false });
  return (
    <Panel title="Ersatzfrage stellen?" sub="Die strittige Frage wird für beide gestrichen, niemand bekommt Punkte dafür. Eine gesetzte Münze bleibt erhalten."
      actions={<><Button onClick={() => send({ type: 'CANCEL_REPLACEMENT' })}>Zurück zur Wertung</Button><Button kind="primary" disabled={!a.p1 || !a.p2} onClick={() => send({ type: 'REPLACE_QUESTION', agreed: a })}>Frage ersetzen</Button></>}>
      <Agree s={s} value={a} onChange={setA} text="stimmt zu" />
    </Panel>
  );
}
function Reveal({ s, send }: { s: Session; send: Send }) {
  const r = s.round!, id = playerWithRole(s, r.turn), good = r.results[id]!;
  const a = s.players[id].name, b = s.players[other(id)].name;
  const effect = good ? 'richtig, 1 Punkt' : 'falsch, kein Punkt';
  return (
    <div className="panel reveal">
      <div className="panel-body">
        <Solution q={r.question} stamp={good} />
        <p className="verdict-line"><b>{a}</b> {r.mode === 'capture' && r.answers[id] !== null && <>schrieb „{shownAnswer(r.question, r.answers[id])}“: </>}{effect}</p>
        {r.turn === 'champion' && <p>{good ? `${b} verliert eine Münze.` : `${b} behält die Münze.`}</p>}
        {r.turn === 'challenger' && r.question.explanation && <p className="explain">{r.question.explanation}</p>}
      </div>
      <div className="actions">
        <Button kind="quiet" onClick={() => send({ type: 'DISPUTE' })}>Wertung ändern</Button>
        <Button kind="primary" onClick={() => send({ type: 'ACCEPT_RESULT' })}>Weiter</Button>
      </div>
    </div>
  );
}
function Summary({ s, send, onCorrect }: { s: Session; send: Send; onCorrect: () => void }) {
  const last = s.committed.at(-1)!, chal = playerWithRole(s, 'challenger');
  const a = s.players[chal].name, b = s.players[other(chal)].name;
  const { p1, p2 } = s.scores;
  const over = determineOutcome(s);
  const story = last.doubt === null ? `${a} holt den entscheidenden Punkt.` : last.doubt === false ? `${a} hat ${b} geglaubt. Der Zettel bleibt verdeckt.` : last.champion ? `${a} hat gezweifelt, aber ${b} lag richtig. Eine Münze ist weg.` : `${a} hat zu Recht gezweifelt und behält die Münze.`;
  return (
    <Panel className="summary" title={over ? 'Die Entscheidung ist gefallen' : p1 === p2 ? 'Gleichstand' : `${s.players[p1 > p2 ? 'p1' : 'p2'].name} führt`} sub={`${story}${last.corrected ? ' Diese Wertung wurde gemeinsam korrigiert.' : ''}`}
      actions={<><Button kind="quiet" onClick={onCorrect}>Letzte Wertung korrigieren</Button><Button kind="primary" onClick={() => send({ type: 'CONTINUE' })}>{over ? 'Ergebnis verkünden' : 'Nächste Frage'}</Button></>}>
      <Race s={s} />
    </Panel>
  );
}
function CorrectDialog({ s, onClose, send }: { s: Session; onClose: () => void; send: Send }) {
  const last = s.committed.at(-1)!, chal = playerWithRole(s, 'challenger'), champ = other(chal);
  const [v, setV] = useState<{ challenger: boolean; doubt: boolean | null; champion: boolean | null }>({ challenger: last.challenger, doubt: last.doubt, champion: last.champion });
  const [a, setA] = useState<Pair<boolean>>({ p1: false, p2: false });
  const wins = winsAtOnce(s, v.challenger);
  const result: RoundResult = wins ? { challenger: true, doubt: null, champion: null } : { ...v, champion: v.doubt ? v.champion : null };
  const complete = wins || v.doubt === false || (v.doubt === true && v.champion !== null);
  return (
    <Dialog title="Letzte Wertung korrigieren" onClose={onClose}>
      <p>{last.question.prompt} <b>{formatAnswer(last.question)}</b></p>
      <div className="verdicts stack-verdicts">
        <Segments s={s} id={chal} legend={`Antwort von ${s.players[chal].name}`} value={v.challenger} options={RIGHT_WRONG} onChange={(x) => setV({ ...v, challenger: x })} />
        {!wins && <Segments s={s} id={chal} legend={`Entscheidung von ${s.players[chal].name}`} value={v.doubt} options={['Angezweifelt', 'Geglaubt']} onChange={(x) => setV({ ...v, doubt: x })} />}
        {!wins && v.doubt && <Segments s={s} id={champ} legend={`Antwort von ${s.players[champ].name}`} value={v.champion} options={RIGHT_WRONG} onChange={(x) => setV({ ...v, champion: x })} />}
      </div>
      <Agree s={s} value={a} onChange={setA} text="ist einverstanden" />
      <p className="muted">Punkte und Münzen werden neu berechnet. Die Korrektur steht im Spielverlauf.</p>
      <div className="actions"><Button onClick={onClose}>Abbrechen</Button><Button kind="primary" disabled={!a.p1 || !a.p2 || !complete} onClick={() => { send({ type: 'CORRECT_LAST', agreed: a, result }); onClose(); }}>Korrektur übernehmen</Button></div>
    </Dialog>
  );
}
function Exhausted({ send }: { send: Send }) {
  const [none, setNone] = useState(false);
  return (
    <Panel title="Keine Fragen mehr" sub={none ? 'Es gibt keine weitere geprüfte Frage. Ihr könnt das Finale unentschieden beenden.' : 'Die vorbereiteten Fragen sind aufgebraucht. Ihr könnt eine weitere aus dem Fragenpool spielen oder das Finale unentschieden beenden.'}
      actions={<><Button onClick={() => send({ type: 'ACCEPT_DRAW' })}>Unentschieden beenden</Button>{!none && <Button kind="primary" onClick={() => { if (!store.supplyQuestion()) setNone(true); }}>Weitere Frage</Button>}</>} />
  );
}
function Finish({ s, onLeave, onRematch }: { s: Session; onLeave: () => void; onRematch: () => void }) {
  const [detail, setDetail] = useState(false);
  const w = s.outcome!.winner;
  const title = w ? `${s.players[w].name} gewinnt` : s.outcome!.reason === 'draw' ? 'Unentschieden' : 'Partie abgebrochen';
  return (
    <Panel className="finish" title={title} sub={s.outcome!.reason === 'aborted' ? 'Es gibt keinen Sieger.' : `${w ? (s.players[w].role === 'champion' ? 'Die Show ist verteidigt. ' : `${s.players[w].name} übernimmt die Show. `) : ''}Endstand ${s.scores.p1} : ${s.scores.p2}${s.outcome!.reason === 'coins' ? ', alle Münzen verloren' : ''}`}
      actions={<><Button kind="quiet" onClick={onLeave}>Zum Start</Button>{s.committed.length > 0 && <Button kind="quiet" onClick={() => setDetail(true)}>Spielübersicht</Button>}<Button kind="primary" icon="swap" onClick={onRematch}>Revanche</Button></>}>
      {w && <div className="winner" style={colors(s.players[w].color)}><Avatar id={s.players[w].avatar} color={s.players[w].color} mood="cheer" /></div>}
      <Moments s={s} />
      {detail && <Dialog title="Spielübersicht" wide onClose={() => setDetail(false)}><Overview s={s} /></Dialog>}
    </Panel>
  );
}
/** Entscheidende Momente, ausschließlich aus verbuchten Runden abgeleitet. */
function Moments({ s }: { s: Session }) {
  if (s.outcome?.reason === 'aborted' || !s.committed.length) return null;
  const out: string[] = [];
  const chal = playerWithRole(s, 'challenger');
  const n = s.committed.length, a = s.players[chal].name, b = s.players[other(chal)].name;
  const doubts = s.committed.filter((r) => r.doubt), hits = doubts.filter((r) => r.champion === false).length, trusted = s.committed.filter((r) => r.doubt === false).length;
  out.push(`${a}: ${s.committed.filter((r) => r.challenger).length} von ${n} Fragen richtig.`);
  out.push(doubts.length ? `${a} hat ${times(doubts.length)} gezweifelt, davon ${times(hits)} zu Recht.` : `${a} hat nie gezweifelt.`);
  if (trusted) out.push(`${b} wurde ${times(trusted)} geglaubt. Ob das immer stimmte, steht nur auf den Zetteln.`);
  return <ul className="moments">{out.map((t) => <li key={t}>{t}</li>)}</ul>;
}
const times = (n: number) => (n === 0 ? 'keinmal' : n === 1 ? 'einmal' : `${n}-mal`);
function Overview({ s }: { s: Session }) {
  const c = playerWithRole(s, 'challenger'), a = s.players[c].name, b = s.players[other(c)].name;
  return (
    <ol className="overview">
      {s.committed.map((r) => (
        <li key={r.key}><p>{r.question.prompt}</p><p><b>{formatAnswer(r.question)}</b></p>
          <p className="muted">{a} {r.challenger ? 'richtig' : 'falsch'}{r.doubt === null ? '' : r.doubt ? `, ${b} angezweifelt und ${r.champion ? 'richtig' : 'falsch'}` : `, ${b} geglaubt`}{r.corrected ? ', korrigiert' : ''}</p>
          {r.question.sourceUrl && <a href={r.question.sourceUrl} target="_blank" rel="noreferrer noopener">{r.question.sourceTitle ?? 'Quelle'}</a>}
        </li>
      ))}
    </ol>
  );
}
