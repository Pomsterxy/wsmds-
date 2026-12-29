import { useEffect, useState, type CSSProperties } from 'react';
import { Host } from '../components/Host';
import { Icon } from '../components/Icon';
import { ScoreLine } from '../components/ScoreLine';
import { Button, Dialog } from '../components/ui';
import { applyUpdate, usePwa } from '../pwa/register';
import { store, useApp } from '../store';
import type { Route } from '../App';

export function HomeScreen({ go }: { go: (r: Route) => void }) {
  const { stored, damaged, save } = useApp();
  const pwa = usePwa();
  const [ask, setAsk] = useState<null | 'locked' | 'new' | 'busy'>(null);
  useEffect(() => { void store.refreshStored(); const f = () => { if (!document.hidden) void store.refreshStored(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const resume = async (take = false) => { const r = await store.resume(take); if (r === 'ok') go('spiel'); else if (r === 'locked') setAsk('locked'); };
  return (
    <div className="home" data-stored={!!stored} style={{ '--p1': stored?.players.p1.color ?? '#8db8f5', '--p2': stored?.players.p2.color ?? '#7fd1b0' } as CSSProperties}>
      <h1 className="wordmark"><span>Finale</span><small>Das Duell</small></h1>
      <div className="home-host"><div className="beam" aria-hidden="true" /><Host mood="greet" speaking={false} /></div>
      <main className="desk">
        <div className="home-actions">
          {stored ? <><ScoreLine s={stored} scores={stored.scores} note={stored.round ? `Frage ${stored.round.number}` : 'vor der ersten Frage'} /><Button kind="primary" icon="play" onClick={() => void resume()}>Spiel fortsetzen</Button><Button onClick={() => setAsk('new')}>Neues Finale</Button></>
            : <><Button kind="primary" onClick={() => go('vorbereitung')}>Finale starten</Button><p>Zwei Personen, zwei Zettel. Wer blufft besser?</p></>}
          {damaged && <p className="notice" role="alert">Die gespeicherte Partie lässt sich nicht fortsetzen. Sie ist beschädigt oder wurde nach den früheren Regeln begonnen. Ein neues Finale ersetzt sie.</p>}
          {save === 'unavailable' && <p className="notice" role="alert">Der Browser stellt keinen Speicher bereit. Ihr könnt spielen, aber nach dem Schließen des Tabs ist die Partie weg.</p>}
        </div>
        <nav aria-label="Weitere Bereiche">{NAV.map(([to, icon, text]) => <a key={to} href={`#/${to}`}><Icon name={icon} size={24} />{text}</a>)}</nav>
        <footer>{pwa.update ? <span>Eine neue Version ist bereit. <button type="button" className="link" onClick={applyUpdate}>Jetzt aktualisieren</button></span>
          : pwa.offlineReady ? <span>Offline bereit</span> : null}
        {pwa.canInstall && <button type="button" className="link" onClick={() => void pwa.install()}>App installieren</button>}</footer>
      </main>
      {ask === 'locked' && <Dialog title="Partie läuft in einem anderen Tab" onClose={() => setAsk(null)}><p>Wenn du hier weiterspielst, wird der andere Tab angehalten.</p><div className="actions"><Button onClick={() => setAsk(null)}>Abbrechen</Button><Button kind="primary" onClick={() => { setAsk(null); void resume(true); }}>Hier weiterspielen</Button></div></Dialog>}
      {ask === 'new' && <Dialog title="Neues Finale beginnen?" onClose={() => setAsk(null)}><p>Die unterbrochene Partie wird dabei gelöscht.</p><div className="actions"><Button onClick={() => setAsk(null)}>Abbrechen</Button><Button kind="danger" onClick={async () => { if (await store.discardStored()) { setAsk(null); go('vorbereitung'); } else setAsk('busy'); }}>Löschen und neu beginnen</Button></div></Dialog>}
      {ask === 'busy' && <Dialog title="Partie läuft in einem anderen Tab" onClose={() => setAsk(null)}><p>Beende oder verlasse die Partie dort, bevor du hier eine neue beginnst.</p><div className="actions"><Button kind="primary" onClick={() => setAsk(null)}>Verstanden</Button></div></Dialog>}
    </div>
  );
}
const NAV = [['regeln', 'book', 'Regeln'], ['fragen', 'cards', 'Fragen'], ['verlauf', 'clock', 'Verlauf'], ['einstellungen', 'sliders', 'Einstellungen']] as const;
