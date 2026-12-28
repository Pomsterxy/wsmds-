import { useState, type CSSProperties } from 'react';
import { Avatar, AVATAR_IDS, AVATARS, PLAYER_COLORS } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { Button, Choice, Dialog, Page } from '../components/ui';
import { other, PLAYER_IDS, type Player, type PlayerId } from '../game/engine';
import { COIN_CHOICES, STANDARD_RULES as R } from '../game/rules';
import { MIN_QUESTIONS, poolStatus } from '../game/selection';
import { store, useApp } from '../store';
import type { Route } from '../App';
import { TestVoice } from './SettingsScreen';

export type Players = Record<PlayerId, Player>;
const FRESH: Players = {
  p1: { id: 'p1', name: '', avatar: 'wolke', color: PLAYER_COLORS[0]![0], role: 'champion' },
  p2: { id: 'p2', name: '', avatar: 'kaktus', color: PLAYER_COLORS[2]![0], role: 'challenger' },
};
export function SetupScreen({ go, initial }: { go: (r: Route) => void; initial: Players | null }) {
  const { settings, pool, usage } = useApp();
  const [p, setP] = useState<Players>(initial ?? FRESH);
  const [locked, setLocked] = useState(false);
  const [drawn, setDrawn] = useState('');
  const status = poolStatus(pool, usage);
  const edit = (id: PlayerId, x: Partial<Player>) => setP((v) => ({ ...v, [id]: { ...v[id], ...x } }));
  const setChampion = (id: PlayerId) => setP((v) => ({ ...v, [id]: { ...v[id], role: 'champion' }, [other(id)]: { ...v[other(id)], role: 'challenger' } }));
  const shown = (id: PlayerId) => p[id].name.trim() || (id === 'p1' ? 'Spieler 1' : 'Spieler 2');
  const same = shown('p1').toLowerCase() === shown('p2').toLowerCase();
  const start = async (take = false) => {
    const players = { p1: { ...p.p1, name: shown('p1') }, p2: { ...p.p2, name: shown('p2') } };
    if ((await store.start(players, take)) === 'ok') go('spiel'); else setLocked(true);
  };
  return (
    <Page title={initial ? 'Revanche' : 'Wer spielt?'} onBack={() => go('')}>
      <form className="setup" onSubmit={(e) => { e.preventDefault(); if (!same && status.enough) void start(); }}>
        <div className="setup-players">
          {PLAYER_IDS.map((id, i) => (
            <fieldset key={id} className="setup-player" style={{ '--c': p[id].color } as CSSProperties}>
              <legend className="sr">Person {i + 1}</legend>
              <div className="setup-top"><Avatar id={p[id].avatar} color={p[id].color} size={104} mood={p[id].role === 'champion' ? 'happy' : 'neutral'} />
                <label className="field"><span>Name</span><input value={p[id].name} placeholder={i ? 'Spieler 2' : 'Spieler 1'} maxLength={18} autoComplete="off" onChange={(e) => edit(id, { name: e.target.value })} /></label></div>
              <div className="swatches" role="radiogroup" aria-label={`Farbe von ${shown(id)}`}>
                {PLAYER_COLORS.map(([c, n]) => <label key={c} title={n} style={{ '--c': c } as CSSProperties}><input type="radio" name={`color-${id}`} aria-label={n} checked={p[id].color === c} disabled={p[other(id)].color === c} onChange={() => edit(id, { color: c })} /><i>{p[id].color === c && <Icon name="check" size={18} />}</i></label>)}
              </div>
              <div className="avatars" role="radiogroup" aria-label={`Figur von ${shown(id)}`}>
                {AVATAR_IDS.map((a) => <label key={a} title={AVATARS[a]!.name}><input type="radio" name={`avatar-${id}`} aria-label={AVATARS[a]!.name} checked={p[id].avatar === a} disabled={p[other(id)].avatar === a} onChange={() => edit(id, { avatar: a })} /><i><Avatar id={a} color={p[id].color} size="100%" /></i></label>)}
              </div>
            </fieldset>
          ))}
        </div>
        {same && <p className="notice" role="alert">Gebt euch verschiedene Namen, damit Kegel euch auseinanderhalten kann.</p>}
        <section className="setup-block">
          <Choice label="Wer ist Showmaster?" value={p.p1.role === 'champion' ? 'p1' : 'p2'} options={[['p1', shown('p1')], ['p2', shown('p2')]]} onChange={(v) => { setChampion(v); setDrawn(''); }} />
          <div className="inline"><Button onClick={() => { const w: PlayerId = crypto.getRandomValues(new Uint8Array(1))[0]! % 2 ? 'p1' : 'p2'; setChampion(w); setDrawn(`Das Los fällt auf ${shown(w)}.`); }}>Rollen auslosen</Button><span role="status">{drawn}</span></div>
          <Choice label={`Münzen für ${shown(p.p1.role === 'challenger' ? 'p1' : 'p2')}`} value={settings.coins} options={COIN_CHOICES.map((n) => [n, n === 1 ? '1 Münze' : `${n} Münzen`] as const)} onChange={(v) => store.setSettings({ coins: v })} />
          <p className="muted">Je weniger Münzen, desto schwerer für die Herausforderung.</p>
        </section>
        <section className="setup-block rules-short">
          <h2>So läuft das Duell</h2>
          <ul>
            <li>Beide schreiben ihre Antwort verdeckt auf.</li>
            <li>Zuerst wird der Herausforderer geprüft: richtig bringt 1 Punkt.</li>
            <li>Dann entscheidet er, ob er dem Showmaster glaubt. Wenn ja, bekommt der Showmaster den Punkt ungesehen.</li>
            <li>Wenn nein, setzt er eine Münze. Lag der Showmaster richtig, ist sie weg. Lag er falsch, gibt es keinen Punkt.</li>
            <li>Wer zuerst {R.targetPoints} Punkte hat, gewinnt. Ohne Münzen gewinnt der Showmaster.</li>
          </ul>
          <p><b>Legt bereit:</b> für jede Person einen Stift und einen eigenen Zettel.</p>
        </section>
        <section className="setup-block">
          <Choice label="Bedenkzeit" value={settings.thinkingSeconds} options={[[null, 'Ohne Limit'], [30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s']]} onChange={(v) => store.setSettings({ thinkingSeconds: v })} />
          <Choice label="Kegels Stil" value={settings.persona} options={[['adaptive', 'Passend'], ['professional', 'Sachlich'], ['humorous', 'Humorvoll'], ['dramatic', 'Dramatisch']]} onChange={(v) => store.setSettings({ persona: v })} />
          <TestVoice />
        </section>
        {!status.enough ? <p className="notice" role="alert">Für ein Finale braucht ihr mindestens {MIN_QUESTIONS} geprüfte Fragen, Schätzfragen zählen nicht mit. Vorhanden sind {status.playable}. <a href="#/fragen">Fragen freigeben oder ergänzen</a></p>
          : status.needsReuse && <p className="notice">Nicht genug neue Fragen übrig. Einige kommen wieder vor, die ältesten zuerst.</p>}
        <div className="sticky-actions"><Button kind="primary" type="submit" disabled={same || !status.enough}>Finale beginnen</Button></div>
      </form>
      {locked && <Dialog title="Partie läuft in einem anderen Tab" onClose={() => setLocked(false)}><p>Wenn du hier beginnst, wird die Partie im anderen Tab beendet und gelöscht.</p><div className="actions"><Button onClick={() => setLocked(false)}>Abbrechen</Button><Button kind="danger" onClick={() => { setLocked(false); void start(true); }}>Hier neu beginnen</Button></div></Dialog>}
    </Page>
  );
}
