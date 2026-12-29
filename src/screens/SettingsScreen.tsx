import { useEffect, useRef, useState } from 'react';
import { Host } from '../components/Host';
import { Button, Choice, Dialog, Page, Slider, Switch } from '../components/ui';
import { buzz } from '../device';
import { dictationSupported } from '../moderator/dictation';
import { VOICE_BYTES } from '../moderator/recorded';
import { germanVoices } from '../moderator/speech';
import { fetchVoice, usePwa } from '../pwa/register';
import { createBackup, readBackup, restoreBackup, type Backup } from '../storage/backup';
import type { DataKind } from '../storage/persistence';
import { store, useApp, useSpeech } from '../store';
import { download } from '../utils/format';

const percent = (v: number) => `${Math.round(v * 100)} %`;
function useVoices() {
  const [voices, setVoices] = useState(germanVoices);
  useEffect(() => {
    const f = () => setVoices(germanVoices());
    f();
    window.speechSynthesis?.addEventListener?.('voiceschanged', f);
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', f);
  }, []);
  return voices;
}
export function TestVoice() {
  const { settings } = useApp();
  const speech = useSpeech();
  const voices = useVoices();
  const on = speech.speaking;
  useEffect(() => () => store.speech.cancel(), []);
  return (
    <div className="voice-test">
      <Host mood="idle" speaking={on} />
      <div>
        <Button icon={on ? 'close' : 'sound'} onClick={() => {
          if (on) { store.speech.cancel(); return; }
          store.audio.unlock(); store.audio.play('question'); store.speech.retry();
          void store.speech.run([store.dialogue.line('test', {}, { persona: settings.persona, humor: settings.humor, tense: false })], { enabled: settings.speechOn, rate: settings.rate, volume: settings.speechVolume, voiceURI: settings.voiceURI });
        }}>{on ? 'Test beenden' : 'Ton testen'}</Button>
        <p role="status">{on ? speech.line?.text : speech.failed ? 'Der Ton antwortet nicht. Margot spricht im Textmodus.' : !settings.speechOn ? 'Die Stimme ist ausgeschaltet. Margot spricht im Textmodus.' : voices.length || settings.voiceURI === null ? '' : 'Auf diesem Gerät ist keine deutsche Stimme verfügbar. Margot spricht im Textmodus.'}</p>
      </div>
    </div>
  );
}

function VoiceStatus() {
  const { voice } = usePwa();
  const size = `${Math.round(VOICE_BYTES / 1e6)} MB`;
  return (
    <div className="voice-status">
      <p className="muted" role="status">Margots Stimme ist mit einer KI erzeugt und fest aufgenommen. {voice === 'ready' ? 'Sie ist auf diesem Gerät gespeichert und spricht auch ohne Internet.' : voice === 'loading' ? `Die Aufnahmen werden gespeichert (${size}).` : 'Eigene Fragen liest die Stimme des Geräts vor.'}</p>
      {(voice === 'idle' || voice === 'failed') && 'serviceWorker' in navigator && navigator.serviceWorker.controller && <Button kind="quiet" onClick={() => fetchVoice(true)}>{voice === 'failed' ? 'Speichern erneut versuchen' : `Für offline speichern (${size})`}</Button>}
    </div>
  );
}

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  return <Page title="Einstellungen" onBack={onBack}><SettingsPanel /></Page>;
}
export function SettingsPanel({ inGame = false }: { inGame?: boolean }) {
  const { settings: s, settingsSaved } = useApp();
  const voices = useVoices();
  const set = store.setSettings.bind(store);
  return (
    <div className="settings">
      <section><h2>Stimme</h2>
        <Switch label="Margot spricht" hint="Alles Gesagte erscheint immer auch als Text." checked={s.speechOn} onChange={(v) => set({ speechOn: v })} />
        {voices.length > 0 && <label className="row field-row"><span>Stimme</span><select value={s.voiceURI ?? ''} onChange={(e) => set({ voiceURI: e.target.value || null })}><option value="">Margot (aufgenommen)</option><option value="device">Stimme des Geräts</option>{voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}{v.localService ? '' : ' (braucht Internet)'}</option>)}</select></label>}
        <Slider label="Tempo" value={s.rate} min={0.6} max={1.5} onChange={(v) => set({ rate: v })} format={(v) => `${v.toFixed(2).replace('.', ',')}×`} />
        <Slider label="Lautstärke der Stimme" value={s.speechVolume} min={0} max={1} onChange={(v) => set({ speechVolume: v })} format={percent} />
        <Switch label="Antwortoptionen vorlesen" checked={s.readOptions} onChange={(v) => set({ readOptions: v })} />
        <VoiceStatus />
        <TestVoice />
      </section>
      <section><h2>Klang</h2>
        <Switch label="Musik und Effekte" checked={s.soundOn} onChange={(v) => { set({ soundOn: v }); if (v) { store.audio.unlock(); store.audio.play('ready'); } }} />
        <Slider label="Gesamtlautstärke" value={s.master} min={0} max={1} onChange={(v) => set({ master: v })} format={percent} />
        <Slider label="Effekte" value={s.effects} min={0} max={1} onChange={(v) => set({ effects: v })} format={percent} />
        <Slider label="Musik" value={s.music} min={0} max={1} onChange={(v) => set({ music: v })} format={percent} />
      </section>
      <section><h2>Moderation</h2>
        <Choice label="Margots Stil" value={s.persona} options={[['adaptive', 'Passend'], ['professional', 'Sachlich'], ['humorous', 'Humorvoll'], ['dramatic', 'Dramatisch']]} onChange={(v) => set({ persona: v })} hint="„Passend“ bleibt bei Routinefragen ruhig und wird spannender, wenn es eng wird." />
        <Choice label="Menge an Humor" value={s.humor} options={[['low', 'Wenig'], ['medium', 'Mittel'], ['high', 'Viel']]} onChange={(v) => set({ humor: v })} />
        <Choice label="Ablauf" value={s.pace} options={[['manual', 'Alles antippen'], ['semi', 'Halbautomatisch'], ['swift', 'Zügig']]} onChange={(v) => set({ pace: v })} hint="Halbautomatisch: Ansagen laufen von selbst weiter. Ihr wertet, entscheidet und startet die nächste Frage." />
      </section>
      <section><h2>Darstellung</h2>
        <Choice label="Helligkeit" value={s.theme} options={[['auto', 'Wie das Gerät'], ['light', 'Hell'], ['dark', 'Dunkel']]} onChange={(v) => set({ theme: v })} />
        <Choice label="Animationen" value={s.motion} options={[['adaptive', 'Passend'], ['subtle', 'Dezent'], ['dynamic', 'Dynamisch'], ['spectacular', 'Spektakulär']]} onChange={(v) => set({ motion: v })} />
        <Switch label="Bewegung reduzieren" hint="Die Systemeinstellung deines Geräts gilt zusätzlich." checked={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
        <Choice label="Textgröße" value={s.textScale} options={[[1, 'Normal'], [1.15, 'Groß'], [1.3, 'Sehr groß']]} onChange={(v) => set({ textScale: v })} />
        {'vibrate' in navigator && <Switch label="Vibration" hint="Kurzes Tastgefühl bei Entscheidungen, sofern das Gerät es kann." checked={s.haptics} onChange={(v) => { set({ haptics: v }); buzz(v, 22); }} />}
        <Switch label="Hoher Kontrast" checked={s.highContrast} onChange={(v) => set({ highContrast: v })} />
      </section>
      <section><h2>Antworten</h2>
        <Choice label="Bedenkzeit" value={s.thinkingSeconds} disabled={inGame} options={[[null, 'Ohne Limit'], [30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s']]} onChange={(v) => set({ thinkingSeconds: v })} hint={inGame ? 'Die Bedenkzeit steht für die laufende Partie fest.' : 'Nach Ablauf fragt Margot nach, bevor die Abgabe endet.'} />
        {dictationSupported() ? <Switch label="Antworten einsprechen" hint="Online-Funktion: Der Browser schickt die Aufnahme meist an seinen Anbieter. Das Mikrofon läuft nur, wenn du es beim Eintragen antippst." checked={s.dictation} onChange={(v) => set({ dictation: v })} />
          : <p className="muted">Dieser Browser unterstützt keine Spracheingabe. Antworten werden getippt.</p>}
      </section>
      {!inGame && <DataSection />}
      {!settingsSaved && <p className="notice" role="alert">Der Browser speichert die Einstellungen nicht. Sie gelten nur bis zum Schließen des Tabs.</p>}
    </div>
  );
}

const WIPE: [DataKind | 'settings', string][] = [['history', 'Spielverlauf'], ['usage', 'Merkliste gespielter Fragen'], ['questions', 'Eigene Fragen'], ['overrides', 'Deaktivierte Grundfragen wieder freigeben'], ['session', 'Unterbrochene Partie'], ['settings', 'Einstellungen zurücksetzen']];
function DataSection() {
  const { settings } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [replace, setReplace] = useState(false);
  const [msg, setMsg] = useState('');
  const [wipe, setWipe] = useState<Set<string> | null>(null);
  const read = async (f: File | undefined) => {
    if (!f) return;
    setMsg('');
    try { if (f.size > 20_000_000) throw new Error('Die Datei ist größer als 20 MB.'); setReplace(false); setBackup(readBackup(await f.text())); } catch (e) { setMsg(`Nicht wiederhergestellt: ${(e as Error).message}`); }
    if (file.current) file.current.value = '';
  };
  return (
    <section><h2>Daten</h2>
      <p className="muted">Alles bleibt in diesem Browser auf diesem Gerät. Wer die Browserdaten löscht, löscht auch Partien und eigene Fragen. Sichere sie deshalb ab und zu als Datei.</p>
      <div className="inline">
        <Button onClick={async () => { try { download(`finale-sicherung-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await createBackup(store.db, settings), null, 2)); setMsg('Sicherung erstellt.'); } catch { setMsg('Die Sicherung konnte nicht erstellt werden, der Speicher ist nicht lesbar.'); } }}>Sicherung herunterladen</Button>
        <Button onClick={() => file.current?.click()}>Sicherung einspielen</Button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Sicherungsdatei" onChange={(e) => void read(e.target.files?.[0])} />
        <Button kind="quiet" onClick={() => setWipe(new Set())}>Daten löschen</Button>
      </div>
      <p role="status">{msg}</p>
      {backup && (
        <Dialog title="Sicherung einspielen?" onClose={() => setBackup(null)}>
          <p>Die Datei enthält {backup.questions.length} eigene Fragen, {backup.history.length} Partien im Verlauf{backup.session ? ' und eine Partie' : ''}. Vorhandene Einträge bleiben erhalten.</p>
          {backup.session && <Switch label="Gespeicherte Partie ersetzen" hint={`${backup.session.players.p1.name} ${backup.session.scores.p1} : ${backup.session.scores.p2} ${backup.session.players.p2.name}`} checked={replace} onChange={setReplace} />}
          <div className="actions"><Button onClick={() => setBackup(null)}>Abbrechen</Button><Button kind="primary" onClick={async () => {
            try { const r = await restoreBackup(store.db, backup, { replaceSession: replace }); store.setSettings(backup.settings); await store.refresh(); await store.refreshStored(); setMsg(`Eingespielt: ${r.questions} Fragen, ${r.history} Partien im Verlauf.`); } catch { setMsg('Das Einspielen ist fehlgeschlagen, der Speicher ist nicht beschreibbar.'); }
            setBackup(null);
          }}>Einspielen</Button></div>
        </Dialog>
      )}
      {wipe && (
        <Dialog title="Welche Daten löschen?" onClose={() => setWipe(null)}>
          <div className="agree">{WIPE.map(([k, l]) => <label key={k}><input type="checkbox" checked={wipe.has(k)} onChange={(e) => { const n = new Set(wipe); if (e.target.checked) n.add(k); else n.delete(k); setWipe(n); }} /><span>{l}</span></label>)}</div>
          <p className="muted">Gelöschte Daten lassen sich nur aus einer Sicherung zurückholen. Der Grundpool bleibt immer erhalten.</p>
          <div className="actions"><Button onClick={() => setWipe(null)}>Abbrechen</Button><Button kind="danger" disabled={!wipe.size} onClick={async () => { const kinds = [...wipe].filter((k) => k !== 'settings') as DataKind[]; try { await store.clearData(kinds, wipe.has('settings')); setMsg('Gelöscht.'); } catch { setMsg('Das Löschen ist fehlgeschlagen.'); } setWipe(null); }}>Ausgewählte löschen</Button></div>
        </Dialog>
      )}
    </section>
  );
}
