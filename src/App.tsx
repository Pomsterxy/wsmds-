import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { other, type Player, type PlayerId, type Session } from './game/engine';
import { GameScreen } from './screens/GameScreen';
import { HomeScreen } from './screens/HomeScreen';
import { HistoryScreen, RulesScreen } from './screens/InfoScreens';
import { SettingsScreen } from './screens/SettingsScreen';
import { SetupScreen, type Players } from './screens/SetupScreen';
import { store, useApp } from './store';

const QuestionsScreen = lazy(() => import('./screens/QuestionsScreen'));
export type Route = '' | 'vorbereitung' | 'spiel' | 'einstellungen' | 'fragen' | 'regeln' | 'verlauf';
const read = () => location.hash.replace(/^#\/?/, '') as Route;

export function App() {
  const { ready, settings, session } = useApp();
  const [route, setRoute] = useState<Route>(read);
  const [rematch, setRematch] = useState<Players | null>(null);
  const go = (r: Route) => { location.hash = `#/${r}`; };
  useEffect(() => {
    const f = () => { setRoute(read()); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  // Zurück-Taste während der Partie: anhalten und sichern statt verlieren.
  const before = useRef(route);
  useEffect(() => { if (before.current === 'spiel' && route !== 'spiel') void store.leave(); before.current = route; }, [route]);
  useEffect(() => { if (ready && route === 'spiel' && !session) location.replace('#/'); }, [route, ready, session]);
  useEffect(() => { if (route !== 'vorbereitung') setRematch(null); }, [route]);
  useEffect(() => {
    const root = document.documentElement;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => { root.dataset.motion = settings.reduceMotion || mq.matches ? 'none' : settings.motion; };
    apply();
    root.dataset.contrast = settings.highContrast ? 'high' : 'normal';
    root.style.setProperty('--text-scale', String(settings.textScale));
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings]);

  if (!ready) return <p className="loading" role="status">Lädt …</p>;
  const home = () => go('');
  if (route === 'spiel' && session) return <GameScreen onLeave={home} onRematch={(s) => { setRematch(swapped(s)); go('vorbereitung'); }} />;
  switch (route) {
    case 'vorbereitung': return <SetupScreen key={rematch ? 'r' : 'n'} go={go} initial={rematch} />;
    case 'einstellungen': return <SettingsScreen onBack={home} />;
    case 'regeln': return <RulesScreen onBack={home} />;
    case 'verlauf': return <HistoryScreen onBack={home} />;
    case 'fragen': return <Suspense fallback={<p className="loading" role="status">Lädt …</p>}><QuestionsScreen onBack={home} /></Suspense>;
    default: return <HomeScreen go={go} />;
  }
}
/** Revanche: gleiche Personen, Rollen getauscht. In der Vorbereitung lässt sich das zurückdrehen. */
function swapped(s: Session): Players {
  const flip = (id: PlayerId): Player => ({ ...s.players[id], role: s.players[other(id)].role });
  return { p1: flip('p1'), p2: flip('p2') };
}
