import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Avatar, type AvatarMood } from '../components/Avatar';
import { Confetti } from '../components/Confetti';
import { Icon } from '../components/Icon';
import { Kegel } from '../components/Kegel';
import { Button, Dialog, IconButton } from '../components/ui';
import { canReplace, compareEstimates, PLAYER_IDS, playerWithRole, riskLeft, type Action, type PlayerId, type Session } from '../game/engine';
import { dictate, dictationSupported } from '../moderator/dictation';
import { DIFFICULTY_LABEL, type Question } from '../questions/types';
import { stepToken, store, useApp, useSpeech } from '../store';
import { formatAnswer, formatNumber } from '../utils/format';
import { SettingsPanel } from './SettingsScreen';
import { deltaText, moodFor, phaseTitle, useDirector } from './useDirector';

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

  // Tab im Hintergrund oder Sperrbildschirm: Partie anhalten.
  useEffect(() => {
    const hide = () => { if (document.hidden) { if (over) store.quiet(); else store.pause(); } };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [over]);
  // Fokus bei jedem Schritt an den Anfang der neuen Szene setzen, damit Tastatur und Screenreader folgen.
  useEffect(() => { main.current?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [token]);

  const leadChange = s.phase === 'STRATEGY_WINDOW' ? playerWithRole(s, 'challenger') : s.phase === 'FINISH' ? s.outcome?.winner ?? null : null;
  const big = s.phase === 'INTRO' || over;
  const bubble = speech.line?.kind === 'question' ? null : speech.line?.text;
  return (
    <div className="stage" data-phase={s.phase} data-focus-player={leadChange ?? 'none'} data-big={big}>
      <header className="topbar">
        <div className="progress">
          <strong>{s.round?.kind === 'tiebreak' ? 'Schätzfrage' : s.round ? `Frage ${s.round.number} von ${s.rules.regularRounds}` : 'Finale'}</strong>
          <ol aria-hidden="true">{Array.from({ length: s.rules.regularRounds }, (_, i) => <li key={i} data-state={i < s.committed.length ? 'done' : s.round?.kind === 'regular' && i === s.round.number - 1 ? 'now' : 'open'} />)}</ol>
        </div>
        {save === 'unavailable' && <span className="save-warn" role="status">Speicherung nicht verfügbar</span>}
        <IconButton label={settings.soundOn || settings.speechOn ? 'Ton ausschalten' : 'Ton einschalten'} icon={settings.soundOn || settings.speechOn ? 'sound' : 'mute'} onClick={() => { const on = !(settings.soundOn || settings.speechOn); store.setSettings({ soundOn: on, speechOn: on }); if (!on) window.speechSynthesis?.cancel(); }} />
        {!over && <IconButton label="Pause" icon="pause" onClick={() => store.pause()} />}
      </header>

      {PLAYER_IDS.map((id) => <PlayerPanel key={id} s={s} id={id} lit={leadChange === id} />)}

      <section className="host" aria-label="Moderation">
        <div className="spot"><div className="beam" aria-hidden="true" /><Kegel mood={moodFor(s)} speaking={speech.speaking} /></div>
        <p className="bubble" role="status" data-empty={!bubble}>{bubble ?? (speech.line ? 'Ich lese vor …' : '')}</p>
      </section>

      <main className="scene" ref={main} key={token} aria-label={phaseTitle(s)}>
        <Scene s={s} send={send} onCorrect={() => setDialog('correct')} onLeave={onLeave} onRematch={() => onRematch(s)} />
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
function confettiAmount() {
  const m = document.documentElement.dataset.motion;
  return m === 'none' || m === 'subtle' ? 0 : m === 'spectacular' ? 260 : 130;
}

function PauseInfo({ s }: { s: Session }) {
  const { save } = useApp();
  return (
    <>
      <p>{s.round ? <>{s.round.kind === 'tiebreak' ? 'Schätzfrage' : `Frage ${s.round.number} von ${s.rules.regularRounds}`}, {phaseTitle(s)}. </> : null}
        {s.players.p1.name} {s.scores.p1}, {s.players.p2.name} {s.scores.p2}.</p>
      {s.phase === 'THINKING' && s.round?.remainingMs != null && <p>Restliche Bedenkzeit: {Math.ceil(s.round.remainingMs / 1000)} Sekunden. Die Uhr steht.</p>}
      <p className="muted">{save === 'saved' ? 'Lokal gesichert.' : save === 'pending' ? 'Speicherung ausstehend …' : 'Speicherung nicht verfügbar. Lass diesen Tab offen.'}</p>
    </>
  );
}

function PlayerPanel({ s, id, lit }: { s: Session; id: PlayerId; lit: boolean }) {
  const p = s.players[id];
  const r = s.round;
  const shown = s.phase === 'REVEAL' && r ? r.results[id] : null;
  const mood: AvatarMood = s.phase === 'FINISH' ? (s.outcome?.winner === id ? 'cheer' : s.outcome?.winner ? 'sad' : 'happy') : shown === true ? 'happy' : shown === false ? 'sad' : s.phase === 'THINKING' && !r?.ready[id] ? 'focus' : 'neutral';
  const noted = s.phase === 'THINKING' && r?.ready[id];
  const summary = s.phase === 'ROUND_SUMMARY' && s.committed.at(-1)?.kind === 'regular';
  return (
    <section className={`player player-${id}`} style={{ '--c': p.color } as CSSProperties} data-lit={lit} aria-label={p.name}>
      <Avatar id={p.avatar} color={p.color} mood={mood} />
      <div className="player-text">
        <h2>{p.name}</h2>
        <p className="role"><Icon name={p.role === 'champion' ? 'crown' : 'bolt'} size={18} />{p.role === 'champion' ? 'Titelverteidiger' : 'Herausforderer'}</p>
        {p.role === 'challenger' && <p className="risk-left" aria-label={`${riskLeft(s)} von ${s.rules.riskUses} Risiko-Aktionen übrig`}>Risiko {Array.from({ length: s.rules.riskUses }, (_, i) => <i key={i} data-used={i >= riskLeft(s)} />)}</p>}
      </div>
      <p className="score"><span className="sr">Punkte: </span><b key={s.scores[id]}>{s.scores[id]}</b>{summary && <em>{deltaText(s, id)}</em>}</p>
      {noted && <p className="noted"><Icon name="check" size={18} />{r!.ready[id] === 'noted' ? 'Notiert' : 'Ohne Antwort'}</p>}
    </section>
  );
}

function Scene({ s, send, onCorrect, onLeave, onRematch }: { s: Session; send: Send; onCorrect: () => void; onLeave: () => void; onRematch: () => void }) {
  const r = s.round;
  const speech = useSpeech();
  const nm = (id: PlayerId) => s.players[id].name;
  const chal = playerWithRole(s, 'challenger');
  switch (s.phase) {
    case 'INTRO':
      return <Panel title={`${nm(playerWithRole(s, 'champion'))} gegen ${nm(chal)}`} actions={<Button kind="primary" onClick={() => send({ type: 'BEGIN' })}>{speech.speaking ? 'Überspringen und starten' : 'Erste Frage'}</Button>}><Versus s={s} /></Panel>;
    case 'ROUND_PREPARE':
      return <Panel title={r!.question.category} sub={r!.kind === 'tiebreak' ? 'Schätzfrage: Die kleinere Abweichung gewinnt.' : `Schwierigkeit ${DIFFICULTY_LABEL[r!.question.difficulty]}`} actions={<Button kind="primary" onClick={() => send({ type: 'ROUND_READY' })}>Weiter</Button>} />;
    case 'STRATEGY_WINDOW':
      return (
        <Panel title={`${nm(chal)}, gehst du ins Risiko?`} sub={`Thema ${r!.question.category}, Schwierigkeit ${DIFFICULTY_LABEL[r!.question.difficulty]}. Noch ${riskLeft(s)} ${riskLeft(s) === 1 ? 'Risiko-Aktion' : 'Risiko-Aktionen'}.`}
          actions={<><Button icon="bolt" onClick={() => send({ type: 'STRATEGY', risk: true })}>Risiko einsetzen</Button><Button kind="primary" onClick={() => send({ type: 'STRATEGY', risk: false })}>Sicher spielen</Button></>}>
          <dl className="odds"><div><dt>Risiko</dt><dd>richtig +{s.rules.riskPointsCorrect}</dd><dd>falsch −{-s.rules.riskPointsWrong}</dd></div><div><dt>Sicher</dt><dd>richtig +{s.rules.pointsCorrect}</dd><dd>falsch 0</dd></div></dl>
        </Panel>
      );
    case 'QUESTION_PRESENT':
      return <QuestionView q={r!.question} risk={r!.risk} actions={<Button kind="primary" onClick={() => send({ type: 'QUESTION_READ' })}>{speech.speaking ? 'Vorlesen überspringen' : 'Bedenkzeit starten'}</Button>} />;
    case 'THINKING': return <Thinking s={s} send={send} />;
    case 'ANSWERS_LOCKED':
      return (
        <Panel title="Beide Antworten liegen vor" sub="Ab jetzt werden die Zettel nicht mehr geändert."
          actions={<>{r!.kind === 'regular' && <Button onClick={() => send({ type: 'CHOOSE_MODE', mode: 'quick' })}>Schnellwertung</Button>}<Button kind="primary" icon="pen" onClick={() => send({ type: 'CHOOSE_MODE', mode: 'capture' })}>{r!.ready.p1 === 'none' && r!.ready.p2 === 'none' ? 'Auflösen' : 'Antworten eintragen'}</Button></>}>
          {r!.kind === 'regular' && <p className="muted">In der Schnellwertung seht ihr die Lösung und vergleicht selbst.</p>}
        </Panel>
      );
    case 'CAPTURE': return <Capture s={s} send={send} />;
    case 'EVALUATE': return <Panel title="Wer liegt richtig?" className="suspense" actions={<Button onClick={() => send({ type: 'EVALUATION_SHOWN' })}>Sofort auflösen</Button>}><div className="scan" aria-hidden="true"><i /><i /><i /></div></Panel>;
    case 'CONFIRM': return <Confirm s={s} send={send} />;
    case 'QUESTION_REPLACEMENT': return <Replacement s={s} send={send} />;
    case 'REVEAL': return <Reveal s={s} send={send} />;
    case 'ROUND_SUMMARY': return <Summary s={s} send={send} onCorrect={onCorrect} />;
    case 'TIEBREAK': return <Panel title="Gleichstand" sub={`Beide haben ${s.scores.p1} Punkte. Eine Schätzfrage entscheidet: Wer mit seiner Zahl näher an der Lösung liegt, gewinnt.`} actions={<Button kind="primary" onClick={() => send({ type: 'CONTINUE' })}>Zur Schätzfrage</Button>} />;
    case 'TIEBREAK_EXHAUSTED': return <Exhausted send={send} />;
    case 'FINISH': case 'ABORTED': return <Finish s={s} onLeave={onLeave} onRematch={onRematch} />;
  }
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
function QuestionView({ q, risk, actions, children }: { q: Question; risk: boolean; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="panel question">
      <div className="panel-body">
        {risk && <p className="risk-tag"><Icon name="bolt" size={18} />Risiko aktiv</p>}
        <h1 data-focus tabIndex={-1} data-long={q.prompt.length > 110}>{q.prompt}</h1>
        {q.unit && <p className="sub">Antwort in {q.unit}</p>}
        <Options q={q} />
        {children}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}

function Thinking({ s, send }: { s: Session; send: Send }) {
  const r = s.round!;
  const again = () => { const { settings: x } = store.state; void store.speech.run([{ text: r.question.prompt, kind: 'question' }], { enabled: x.speechOn, rate: x.rate, volume: x.speechVolume, voiceURI: x.voiceURI }); };
  return (
    <QuestionView q={r.question} risk={r.risk}>
      {r.remainingMs !== null && <Timer s={s} send={send} />}
      <div className="ready-grid">
        {PLAYER_IDS.map((id) => (
          <div key={id} className="ready" style={{ '--c': s.players[id].color } as CSSProperties} data-done={r.ready[id] !== null}>
            <button type="button" className="ready-main" aria-pressed={r.ready[id] === 'noted'} onClick={() => { store.audio.play('ready'); send({ type: 'MARK_READY', player: id, value: 'noted' }); }}>
              <Icon name={r.ready[id] === 'noted' ? 'check' : 'pen'} /><span><b>{s.players[id].name}</b>{r.ready[id] === 'noted' ? 'ist fertig' : 'Antwort notiert'}</span>
            </button>
            <button type="button" className="ready-none" aria-pressed={r.ready[id] === 'none'} aria-label={`${s.players[id].name}: keine Antwort`} onClick={() => send({ type: 'MARK_READY', player: id, value: 'none' })}>Keine Antwort</button>
          </div>
        ))}
      </div>
      <Button kind="quiet" icon="replay" onClick={again}>Frage noch einmal vorlesen</Button>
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
      if (sec !== lastTick) { lastTick = sec; if (sec <= 5 && sec > 0) store.audio.play('tick'); }
      if (x === 0 || lastSync - x >= 5000) { lastSync = x; store.dispatch({ type: 'SYNC_TIMER', remainingMs: x }); }
    }, 200);
    return () => { clearInterval(t); store.timerProbe = null; };
  }, [r.remainingMs, running, r.key]);
  const total = Math.max(s.thinkingSeconds! * 1000, r.remainingMs!);
  if (r.remainingMs === 0) {
    const open = PLAYER_IDS.filter((id) => !r.ready[id]).map((id) => s.players[id].name);
    return (
      <div className="time-up" role="alert"><p><b>Die Bedenkzeit ist um.</b> {open.join(' und ')} {open.length > 1 ? 'haben' : 'hat'} noch nicht bestätigt. Bestätigt jetzt, verlängert, oder beendet die Abgabe ohne Antwort.</p>
        <div className="actions"><Button onClick={() => send({ type: 'EXTEND_TIME', ms: 15000 })}>15 Sekunden mehr</Button><Button onClick={() => send({ type: 'TIME_UP_LOCK' })}>Abgabe beenden</Button></div></div>
    );
  }
  const sec = Math.ceil(left / 1000);
  return <div className="timer" role="timer" aria-label={`Noch ${sec} Sekunden`} data-low={sec <= 5}><span style={{ transform: `scaleX(${left / total})` }} /><b>{sec} s</b></div>;
}

function Capture({ s, send }: { s: Session; send: Send }) {
  const r = s.round!;
  const { settings } = useApp();
  const open = PLAYER_IDS.filter((id) => r.ready[id] !== 'none');
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Pair<string>>({ p1: '', p2: '' });
  const [note, setNote] = useState('');
  const [hearing, setHearing] = useState(false);
  const rec = useRef<ReturnType<typeof dictate> | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => () => rec.current?.abort(), []);
  useEffect(() => { if (step > 0) field.current?.focus(); }, [step]);
  const id = open[step]!;
  const q = r.question;
  const numeric = q.type === 'number' || q.type === 'estimate';
  const value = values[id];
  const next = () => { rec.current?.abort(); setHearing(false); setNote(''); if (step + 1 < open.length) setStep(step + 1); else send({ type: 'SUBMIT_ANSWERS', answers: values }); };
  const listen = () => {
    if (hearing) { rec.current?.stop(); return; }
    setNote(''); setHearing(true); store.quiet();
    rec.current = dictate({ text: (t) => setValues((v) => ({ ...v, [id]: t })), error: setNote, end: () => setHearing(false) });
  };
  return (
    <form className="panel capture" style={{ '--c': s.players[id].color } as CSSProperties} onSubmit={(e) => { e.preventDefault(); if (value.trim()) next(); }}>
      <div className="panel-body">
        <p className="sub">{q.prompt}</p>
        <h1 data-focus tabIndex={-1}>Was steht auf dem Zettel von {s.players[id].name}?</h1>
        {step > 0 && <p className="sealed"><Icon name="check" size={18} />Antwort von {s.players[open[0]!].name} ist eingetragen und bleibt bis zur Auswertung verdeckt.</p>}
        {q.type === 'multipleChoice' ? (
          <div className="options pick" role="radiogroup" aria-label="Notierte Option">
            {q.options!.map((o, i) => <label key={o.id} data-on={value === o.id}><input type="radio" name={`pick-${id}`} checked={value === o.id} onChange={() => setValues({ ...values, [id]: o.id })} /><b>{'ABCDEF'[i]}</b><span>{o.text}</span></label>)}
          </div>
        ) : (
          <div className="answer-field">
            <label htmlFor="answer">Antwort{q.unit ? ` in ${q.unit}` : ''}</label>
            <input id="answer" ref={field} key={id} value={value} inputMode={numeric ? 'decimal' : 'text'} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={200} enterKeyHint="done" onChange={(e) => setValues({ ...values, [id]: e.target.value })} />
            {settings.dictation && dictationSupported() && <button type="button" className="icon-btn mic" data-on={hearing} aria-pressed={hearing} aria-label={hearing ? 'Aufnahme beenden' : 'Antwort einsprechen'} onClick={listen}><Icon name="mic" /></button>}
          </div>
        )}
        <p className="field-note" role="status">{hearing ? 'Ich höre zu. Sprich die Antwort ein.' : note}</p>
      </div>
      <div className="actions">
        {step > 0 && <Button kind="quiet" onClick={() => { rec.current?.abort(); setHearing(false); setStep(step - 1); }}>Zurück</Button>}
        <Button kind="primary" type="submit" disabled={!value.trim() || hearing}>{step + 1 < open.length ? 'Eintragen' : 'Auswerten'}</Button>
      </div>
    </form>
  );
}

const letter = (q: Question, id: string | undefined) => { const i = q.options?.findIndex((o) => o.id === id) ?? -1; return i < 0 ? '' : `${'ABCDEF'[i]}: `; };
const shownAnswer = (q: Question, a: string | null) => (a === null ? 'Keine Antwort' : letter(q, a) + (q.options?.find((o) => o.id === a)?.text ?? a));

function Solution({ q }: { q: Question }) {
  return <div className="solution"><p>{q.prompt}</p><h1 data-focus tabIndex={-1}>{letter(q, q.acceptedOptionIds?.[0])}{formatAnswer(q)}</h1></div>;
}
function VerdictPicker({ s, value, onChange, rows }: { s: Session; value: Pair<boolean | null>; onChange: (v: Pair<boolean | null>) => void; rows?: Pair<string> }) {
  return (
    <div className="verdicts">
      {PLAYER_IDS.map((id) => (
        <fieldset key={id} style={{ '--c': s.players[id].color } as CSSProperties}>
          <legend>{s.players[id].name}</legend>
          {rows && <p>{rows[id]}</p>}
          <div className="segments">
            {([[true, 'Richtig'], [false, 'Falsch']] as const).map(([v, t]) => <label key={t}><input type="radio" name={`verdict-${id}`} checked={value[id] === v} onChange={() => onChange({ ...value, [id]: v })} /><span>{t}</span></label>)}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
function Confirm({ s, send }: { s: Session; send: Send }) {
  const r = s.round!;
  const [v, setV] = useState<Pair<boolean | null>>({ ...r.results });
  const row = (id: PlayerId) => `${r.mode === 'quick' && r.ready[id] === 'noted' ? '' : `„${shownAnswer(r.question, r.answers[id])}“. `}${r.evaluations![id].reason}`;
  const ok = v.p1 !== null && v.p2 !== null;
  return (
    <div className="panel">
      <div className="panel-body">
        <Solution q={r.question} />
        {r.question.acceptedVariants.length > 0 && r.question.type === 'text' && <p className="muted">Gilt auch: {r.question.acceptedVariants.slice(0, 5).join(', ')}</p>}
        <VerdictPicker s={s} value={v} onChange={setV} rows={{ p1: row('p1'), p2: row('p2') }} />
      </div>
      <div className="actions">
        {canReplace(s) && <Button kind="quiet" onClick={() => send({ type: 'REQUEST_REPLACEMENT' })}>Wir werden uns nicht einig</Button>}
        {r.mode === 'capture' && <Button onClick={() => send({ type: 'EDIT_ANSWERS' })}>Eingabe ändern</Button>}
        <Button kind="primary" disabled={!ok} onClick={() => send({ type: 'CONFIRM_RESULTS', results: { p1: v.p1!, p2: v.p2! } })}>Gemeinsam bestätigen</Button>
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
    <Panel title="Ersatzfrage stellen?" sub="Die strittige Frage wird für beide gestrichen, niemand bekommt Punkte dafür. Eine eingesetzte Risiko-Aktion wird wieder frei."
      actions={<><Button onClick={() => send({ type: 'CANCEL_REPLACEMENT' })}>Zurück zur Wertung</Button><Button kind="primary" disabled={!a.p1 || !a.p2} onClick={() => send({ type: 'REPLACE_QUESTION', agreed: a })}>Frage ersetzen</Button></>}>
      <Agree s={s} value={a} onChange={setA} text="stimmt zu" />
    </Panel>
  );
}
function Reveal({ s, send }: { s: Session; send: Send }) {
  const r = s.round!;
  const tb = r.kind === 'tiebreak' ? compareEstimates(r.question, r.answers) : null;
  return (
    <div className="panel reveal">
      <div className="panel-body">
        <Solution q={r.question} />
        <ul className="results">
          {PLAYER_IDS.map((id) => {
            const good = r.results[id];
            const dev = tb?.deviation[id];
            const verdict = tb ? (dev == null ? 'keine gültige Zahl' : `${formatNumber(dev)} daneben`) : good ? 'richtig' : r.ready[id] === 'none' ? 'keine Antwort' : 'falsch';
            return <li key={id} data-good={good} style={{ '--c': s.players[id].color } as CSSProperties}><Icon name={good ? 'check' : 'close'} /><b>{s.players[id].name}</b>{r.mode === 'capture' && r.answers[id] !== null && <span className="given">{shownAnswer(r.question, r.answers[id])}</span>}<span>{verdict}</span></li>;
          })}
        </ul>
        {r.question.explanation && <p className="explain">{r.question.explanation}</p>}
        {tb && !tb.winner && <p className="explain">Keine Entscheidung. Es folgt eine weitere Schätzfrage.</p>}
      </div>
      <div className="actions">
        {tb ? r.mode === 'capture' && (r.answers.p1 !== null || r.answers.p2 !== null) && <Button onClick={() => send({ type: 'EDIT_ANSWERS' })}>Eingabe ändern</Button> : <Button onClick={() => send({ type: 'DISPUTE' })}>Wertung ändern</Button>}
        <Button kind="primary" onClick={() => send({ type: 'COMMIT_ROUND' })}>Wertung übernehmen</Button>
      </div>
    </div>
  );
}
function Summary({ s, send, onCorrect }: { s: Session; send: Send; onCorrect: () => void }) {
  const last = s.committed.at(-1)!;
  const { p1, p2 } = s.scores;
  const tb = last.kind === 'tiebreak';
  const winner = tb ? PLAYER_IDS.find((id) => last.results[id]) : undefined;
  const title = tb ? (winner ? `${s.players[winner].name} liegt näher dran` : 'Noch keine Entscheidung') : p1 === p2 ? 'Gleichstand' : `${s.players[p1 > p2 ? 'p1' : 'p2'].name} führt`;
  const finalRegular = !tb && s.committed.length >= s.rules.regularRounds;
  return (
    <Panel title={title} sub={last.corrected ? 'Diese Wertung wurde gemeinsam korrigiert.' : undefined}
      actions={<><Button kind="quiet" onClick={onCorrect}>Letzte Wertung korrigieren</Button><Button kind="primary" onClick={() => send({ type: 'CONTINUE' })}>{winner || (finalRegular && p1 !== p2) ? 'Ergebnis verkünden' : finalRegular || tb ? 'Weiter zur Entscheidung' : 'Nächste Frage'}</Button></>}>
      {!tb && <p className="big-score" aria-hidden="true"><span style={{ '--c': s.players.p1.color } as CSSProperties}>{p1}</span><i>:</i><span style={{ '--c': s.players.p2.color } as CSSProperties}>{p2}</span></p>}
    </Panel>
  );
}
function CorrectDialog({ s, onClose, send }: { s: Session; onClose: () => void; send: Send }) {
  const last = s.committed.at(-1)!;
  const [v, setV] = useState<Pair<boolean | null>>({ ...last.results });
  const [t, setT] = useState<Pair<string>>({ p1: last.answers.p1 ?? '', p2: last.answers.p2 ?? '' });
  const [a, setA] = useState<Pair<boolean>>({ p1: false, p2: false });
  const tb = last.kind === 'tiebreak';
  return (
    <Dialog title="Letzte Wertung korrigieren" onClose={onClose}>
      <p>{last.question.prompt} <b>{formatAnswer(last.question)}</b></p>
      {tb ? PLAYER_IDS.map((id) => <label key={id} className="field"><span>Schätzung von {s.players[id].name}</span><input value={t[id]} inputMode="decimal" onChange={(e) => setT({ ...t, [id]: e.target.value })} /></label>) : <VerdictPicker s={s} value={v} onChange={setV} />}
      <Agree s={s} value={a} onChange={setA} text="ist einverstanden" />
      <p className="muted">Der Spielstand wird neu berechnet. Die Korrektur steht im Spielverlauf.</p>
      <div className="actions"><Button onClick={onClose}>Abbrechen</Button><Button kind="primary" disabled={!a.p1 || !a.p2} onClick={() => { send(tb ? { type: 'CORRECT_LAST', agreed: a, answers: t } : { type: 'CORRECT_LAST', agreed: a, results: { p1: v.p1!, p2: v.p2! } }); onClose(); }}>Korrektur übernehmen</Button></div>
    </Dialog>
  );
}
function Exhausted({ send }: { send: Send }) {
  const [none, setNone] = useState(false);
  return (
    <Panel title="Immer noch Gleichstand" sub={none ? 'Es gibt keine weitere geprüfte Schätzfrage. Ihr könnt das Finale unentschieden beenden.' : 'Die vorbereiteten Schätzfragen sind aufgebraucht. Ihr könnt eine weitere aus dem Fragenpool spielen oder das Finale unentschieden beenden.'}
      actions={<><Button onClick={() => send({ type: 'ACCEPT_DRAW' })}>Unentschieden beenden</Button>{!none && <Button kind="primary" onClick={() => { if (!store.supplyEstimate()) setNone(true); }}>Weitere Schätzfrage</Button>}</>} />
  );
}
function Finish({ s, onLeave, onRematch }: { s: Session; onLeave: () => void; onRematch: () => void }) {
  const [detail, setDetail] = useState(false);
  const w = s.outcome!.winner;
  const title = w ? `${s.players[w].name} gewinnt` : s.outcome!.reason === 'draw' ? 'Unentschieden' : 'Partie abgebrochen';
  return (
    <Panel className="finish" title={title} sub={s.outcome!.reason === 'aborted' ? 'Es gibt keinen Sieger.' : `Endstand ${s.scores.p1} : ${s.scores.p2}${s.outcome!.reason === 'tiebreak' ? ', entschieden durch eine Schätzfrage' : ''}`}
      actions={<><Button onClick={onLeave}>Zum Start</Button>{s.committed.length > 0 && <Button onClick={() => setDetail(true)}>Spielübersicht</Button>}<Button kind="primary" icon="swap" onClick={onRematch}>Revanche</Button></>}>
      {w && <div className="winner" style={{ '--c': s.players[w].color } as CSSProperties}><Avatar id={s.players[w].avatar} color={s.players[w].color} mood="cheer" /></div>}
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
  const risks = s.committed.filter((r) => r.risk);
  if (risks.length) out.push(`${s.players[chal].name} ging ${risks.length === 1 ? 'einmal' : `${risks.length} Mal`} ins Risiko, davon ${risks.filter((r) => r.results[chal]).length} Mal mit Erfolg.`);
  for (const id of PLAYER_IDS) out.push(`${s.players[id].name}: ${s.committed.filter((r) => r.kind === 'regular' && r.results[id]).length} von ${s.committed.filter((r) => r.kind === 'regular').length} Fragen richtig.`);
  return <ul className="moments">{out.map((t) => <li key={t}>{t}</li>)}</ul>;
}
function Overview({ s }: { s: Session }) {
  return (
    <ol className="overview">
      {s.committed.map((r) => (
        <li key={r.key}><p>{r.question.prompt}</p><p><b>{formatAnswer(r.question)}</b></p>
          <p className="muted">{PLAYER_IDS.map((id) => `${s.players[id].name} ${r.kind === 'tiebreak' ? (r.answers[id] ?? 'ohne Zahl') : r.results[id] ? 'richtig' : 'falsch'}`).join(', ')}{r.risk ? ', Risiko eingesetzt' : ''}{r.corrected ? ', korrigiert' : ''}</p>
          {r.question.sourceUrl && <a href={r.question.sourceUrl} target="_blank" rel="noreferrer noopener">{r.question.sourceTitle ?? 'Quelle'}</a>}
        </li>
      ))}
    </ol>
  );
}
