import { useState, type CSSProperties } from 'react';
import { Avatar, AVATAR_IDS, AVATARS, PLAYER_COLORS } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { Button, Choice, Dialog, Page } from '../components/ui';
import { other, PLAYER_IDS, type Player, type PlayerId } from '../game/engine';
import { COIN_CHOICES } from '../game/rules';
import { MIN_QUESTIONS, poolStatus } from '../game/selection';
import { store, useApp } from '../store';
import type { Route } from '../App';
import { RoundSteps } from './InfoScreens';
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
  const [look, setLook] = useState<PlayerId | null>(null);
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
            <section key={id} className="setup-player" aria-label={`Person ${i + 1}`} style={{ '--c': p[id].color } as CSSProperties}>
              <button type="button" className="figure" aria-label={`Figur und Farbe von ${shown(id)} ändern`} onClick={() => setLook(id)}><Avatar id={p[id].avatar} color={p[id].color} mood={p[id].role === 'champion' ? 'happy' : 'neutral'} /><span>Ändern</span></button>
              <label className="field"><span>Name</span><input value={p[id].name} placeholder={i ? 'Spieler 2' : 'Spieler 1'} maxLength={18} autoComplete="off" onChange={(e) => edit(id, { name: e.target.value })} /></label>
              <p className="setup-role"><Icon name={p[id].role === 'champion' ? 'crown' : 'bolt'} size={18} />{p[id].role === 'champion' ? 'Showmaster' : 'Herausforderer'}</p>
            </section>
          ))}
        </div>
        {same && <p className="notice" role="alert">Gebt euch verschiedene Namen, damit Margot euch auseinanderhalten kann.</p>}
        <div className="setup-rows">
          <div className="setup-row">
            <Choice label="Wer ist Showmaster?" value={p.p1.role === 'champion' ? 'p1' : 'p2'} options={[['p1', shown('p1')], ['p2', shown('p2')]]} onChange={(v) => { setChampion(v); setDrawn(''); }} />
            <div className="inline"><Button kind="quiet" icon="swap" onClick={() => { const w: PlayerId = crypto.getRandomValues(new Uint8Array(1))[0]! % 2 ? 'p1' : 'p2'; setChampion(w); setDrawn(`Das Los fällt auf ${shown(w)}.`); }}>Rollen auslosen</Button><span role="status">{drawn}</span></div>
          </div>
          <fieldset className="setup-row coin-choice">
            <legend>Münzen für {shown(p.p1.role === 'challenger' ? 'p1' : 'p2')}</legend>
            <div>{COIN_CHOICES.map((n) => <label key={n}><input type="radio" name="coins" aria-label={n === 1 ? '1 Münze' : `${n} Münzen`} checked={settings.coins === n} onChange={() => store.setSettings({ coins: n })} /><span>{Array.from({ length: n }, (_, i) => <i key={i} className="coin" />)}</span></label>)}</div>
            <p className="muted">{['', 'Sehr schwer: Der erste falsche Zweifel beendet das Finale.', 'Schwer: ein falscher Zweifel ist erlaubt.', 'Am ausgewogensten.'][settings.coins]}</p>
          </fieldset>
        </div>
        <details className="more"><summary>So läuft eine Runde</summary><RoundSteps /></details>
        <details className="more"><summary>Bedenkzeit, Margots Stil und Ton</summary>
          <div className="setup-block">
            <Choice label="Bedenkzeit" value={settings.thinkingSeconds} options={[[null, 'Ohne Limit'], [30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s']]} onChange={(v) => store.setSettings({ thinkingSeconds: v })} />
            <Choice label="Margots Stil" value={settings.persona} options={[['adaptive', 'Passend'], ['professional', 'Sachlich'], ['humorous', 'Humorvoll'], ['dramatic', 'Dramatisch']]} onChange={(v) => store.setSettings({ persona: v })} />
            <TestVoice />
          </div>
        </details>
        {!status.enough ? <p className="notice" role="alert">Für ein Finale braucht ihr mindestens {MIN_QUESTIONS} geprüfte Fragen, Schätzfragen zählen nicht mit. Vorhanden sind {status.playable}. <a href="#/fragen">Fragen freigeben oder ergänzen</a></p>
          : status.needsReuse && <p className="notice">Nicht genug neue Fragen übrig. Einige kommen wieder vor, die ältesten zuerst.</p>}
        <div className="sticky-actions"><Button kind="primary" type="submit" disabled={same || !status.enough}>Finale beginnen</Button></div>
      </form>
      {look && <Dialog title={`Figur für ${shown(look)}`} onClose={() => setLook(null)}>
        <div className="look" style={{ '--c': p[look].color } as CSSProperties}>
          <div className="swatches" role="radiogroup" aria-label={`Farbe von ${shown(look)}`}>
            {PLAYER_COLORS.map(([c, n]) => <label key={c} title={n} style={{ '--c': c } as CSSProperties}><input type="radio" name="color" aria-label={n} checked={p[look].color === c} disabled={p[other(look)].color === c} onChange={() => edit(look, { color: c })} /><i>{p[look].color === c && <Icon name="check" size={20} />}</i></label>)}
          </div>
          <div className="avatars" role="radiogroup" aria-label={`Figur von ${shown(look)}`}>
            {AVATAR_IDS.map((a) => <label key={a} title={AVATARS[a]!.name}><input type="radio" name="avatar" aria-label={AVATARS[a]!.name} checked={p[look].avatar === a} disabled={p[other(look)].avatar === a} onChange={() => edit(look, { avatar: a })} /><i><Avatar id={a} color={p[look].color} size="100%" /></i></label>)}
          </div>
        </div>
        <Button kind="primary" onClick={() => setLook(null)}>Fertig</Button>
      </Dialog>}
      {locked && <Dialog title="Partie läuft in einem anderen Tab" onClose={() => setLocked(false)}><p>Wenn du hier beginnst, wird die Partie im anderen Tab beendet und gelöscht.</p><div className="actions"><Button onClick={() => setLocked(false)}>Abbrechen</Button><Button kind="danger" onClick={() => { setLocked(false); void start(true); }}>Hier neu beginnen</Button></div></Dialog>}
    </Page>
  );
}
