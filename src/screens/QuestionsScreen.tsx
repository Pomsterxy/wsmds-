import { isPlayable } from '../game/selection';
import { useMemo, useRef, useState } from 'react';
import { Button, Dialog, Page } from '../components/ui';
import { checkRows, exportCsv, exportJson, FIELD_LABEL, FIELDS, guessMapping, parseFile, type ImportRow, type Mapping, type ParsedFile } from '../questions/importExport';
import { DIFFICULTY_LABEL, SOURCE_LABEL, STATUS_LABEL, TYPE_LABEL, type Question } from '../questions/types';
import { toQuestion } from '../questions/validate';
import { store, useApp } from '../store';
import { download, formatAnswer } from '../utils/format';
import { newId } from '../utils/rng';

const PAGE = 40;
export default function QuestionsScreen({ onBack }: { onBack: () => void }) {
  const { pool, own } = useApp();
  const [text, setText] = useState('');
  const [cat, setCat] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [origin, setOrigin] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<Question | 'new' | null>(null);
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState('');
  const cats = useMemo(() => [...new Set(pool.map((q) => q.category))].sort((a, b) => a.localeCompare(b, 'de')), [pool]);
  const hits = pool.filter((q) => (!cat || q.category === cat) && (!type || q.type === type) && (!status || q.status === status) && (!origin || (origin === 'own') === (q.sourceType !== 'original-verified')) && (!text || `${q.prompt} ${q.correctAnswer}`.toLowerCase().includes(text.toLowerCase())));
  const ready = pool.filter((q) => q.status === 'verified');
  const selected = pool.find((q) => q.id === open);
  const reset = () => setLimit(PAGE);
  return (
    <Page title="Fragen" onBack={onBack} actions={<><Button onClick={() => setImporting(true)}>Importieren</Button><Button kind="primary" onClick={() => setEdit('new')}>Neue Frage</Button></>}>
      <p>{ready.filter(isPlayable).length} spielbare Fragen. {ready.some((q) => q.type === 'estimate') ? `Dazu ${ready.filter((q) => q.type === 'estimate').length} Schätzfragen, die im Finale nicht vorkommen.` : ''} {own.length ? `${own.length} eigene.` : ''}</p>
      <div className="filters" onChange={reset}>
        <label className="field grow"><span>Suche</span><input type="search" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <details className="more"><summary>Filter{[cat, type, status, origin].filter(Boolean).length ? ` (${[cat, type, status, origin].filter(Boolean).length} aktiv)` : ''}</summary><div>
        <Pick label="Kategorie" value={cat} onChange={setCat} options={cats.map((c) => [c, c])} />
        <Pick label="Typ" value={type} onChange={setType} options={Object.entries(TYPE_LABEL)} />
        <Pick label="Status" value={status} onChange={setStatus} options={Object.entries(STATUS_LABEL)} />
        <Pick label="Herkunft" value={origin} onChange={setOrigin} options={[['base', 'Grundpool'], ['own', 'Eigene']]} />
        </div></details>
      </div>
      <p role="status">{msg || (hits.length === pool.length ? '' : `${hits.length} Treffer`)}</p>
      {!hits.length && <p>Keine Frage passt zu dieser Suche.</p>}
      <ul className="qlist">{hits.slice(0, limit).map((q) => <li key={q.id}><button type="button" onClick={() => setOpen(q.id)}><span>{q.prompt}</span><small>{q.category}, {TYPE_LABEL[q.type]}, {DIFFICULTY_LABEL[q.difficulty]}{q.status !== 'verified' ? <b className="tag">{STATUS_LABEL[q.status]}</b> : null}</small></button></li>)}</ul>
      {hits.length > limit && <Button onClick={() => setLimit(limit + PAGE)}>Weitere anzeigen</Button>}
      {own.length > 0 && <div className="inline export"><Button onClick={() => download('eigene-fragen.json', exportJson(own))}>Eigene als JSON exportieren</Button><Button onClick={() => download('eigene-fragen.csv', exportCsv(own), 'text/csv')}>Eigene als CSV exportieren</Button></div>}
      {selected && !edit && <Detail q={selected} onClose={() => setOpen(null)} onEdit={() => setEdit(selected)} />}
      {edit && <Editor q={edit === 'new' ? null : edit} existing={pool} onClose={() => setEdit(null)} onSaved={(t) => { setEdit(null); setOpen(null); setMsg(t); }} />}
      {importing && <Importer onClose={() => setImporting(false)} onDone={(t) => { setImporting(false); setMsg(t); }} />}
    </Page>
  );
}
function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return <label className="field"><span>{label}</span><select value={value} onChange={(e) => onChange(e.target.value)}><option value="">Alle</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
}
function Detail({ q, onClose, onEdit }: { q: Question; onClose: () => void; onEdit: () => void }) {
  const [del, setDel] = useState(false);
  const own = q.sourceType !== 'original-verified';
  return (
    <Dialog title={q.prompt} onClose={onClose}>
      <dl className="facts">
        <dt>Antwort</dt><dd>{formatAnswer(q)}</dd>
        {q.options && <><dt>Optionen</dt><dd>{q.options.map((o) => o.text).join(', ')}</dd></>}
        {q.acceptedVariants.length > 0 && <><dt>Gilt auch</dt><dd>{q.acceptedVariants.join(', ')}</dd></>}
        {q.toleranceAbsolute !== undefined && <><dt>Toleranz</dt><dd>± {q.toleranceAbsolute}</dd></>}
        {q.explanation && <><dt>Erklärung</dt><dd>{q.explanation}</dd></>}
        <dt>Status</dt><dd>{STATUS_LABEL[q.status]}{q.verifiedAt ? ` am ${new Date(q.verifiedAt).toLocaleDateString('de-DE')}` : ''}, {SOURCE_LABEL[q.sourceType]}</dd>
        <dt>Quelle</dt><dd>{q.sourceUrl ? <a href={q.sourceUrl} target="_blank" rel="noreferrer noopener">{q.sourceTitle ?? 'Quelle öffnen'}</a> : q.sourceTitle ?? 'Keine Quelle angegeben'}</dd>
      </dl>
      {q.status === 'draft' && <p className="notice">{q.sourceType === 'ai-draft' ? 'Diese Frage hat eine KI entworfen. ' : ''}Entwürfe kommen im Finale nicht vor. Prüfe Frage und Lösung an einer verlässlichen Quelle, bevor du sie freigibst.</p>}
      <p className="muted">Änderungen gelten ab der nächsten Partie.</p>
      <div className="actions">
        {own && <Button kind="quiet" onClick={() => setDel(true)}>Löschen</Button>}
        {own && <Button onClick={onEdit}>Bearbeiten</Button>}
        {q.status === 'verified' ? <Button onClick={() => void store.setStatus(q, 'disabled')}>Deaktivieren</Button> : <Button kind="primary" onClick={() => void store.setStatus(q, 'verified')}>{q.status === 'draft' ? 'Geprüft, freigeben' : 'Wieder aktivieren'}</Button>}
      </div>
      {del && <Dialog title="Frage löschen?" onClose={() => setDel(false)}><p>Die Frage wird endgültig aus deinem Bestand entfernt.</p><div className="actions"><Button onClick={() => setDel(false)}>Abbrechen</Button><Button kind="danger" onClick={async () => { await store.removeQuestion(q.id); onClose(); }}>Löschen</Button></div></Dialog>}
    </Dialog>
  );
}
function Editor({ q, existing, onClose, onSaved }: { q: Question | null; existing: Question[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const [f, setF] = useState({
    prompt: q?.prompt ?? '', type: q?.type ?? 'text', category: q?.category ?? 'Eigene Fragen', difficulty: q?.difficulty ?? 'medium', correctAnswer: q ? String(q.correctAnswer).replace(typeof q.correctAnswer === 'number' ? '.' : '\0', ',') : '',
    acceptedVariants: q?.acceptedVariants.join(' | ') ?? '', options: q?.options?.map((o) => o.text).join('\n') ?? '', unit: q?.unit ?? '', toleranceAbsolute: q?.toleranceAbsolute === undefined ? '' : String(q.toleranceAbsolute).replace('.', ','), explanation: q?.explanation ?? '', sourceTitle: q?.sourceTitle ?? '', sourceUrl: q?.sourceUrl ?? '',
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [checked, setChecked] = useState(q?.status === 'verified');
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const now = new Date().toISOString();
    const res = toQuestion({ ...f, options: f.options.split('\n') }, { id: q?.id ?? newId('eigen'), now });
    const twin = res.question && existing.find((x) => x.id !== res.question!.id && x.normalizedFingerprint === res.question!.normalizedFingerprint);
    if (!res.question || twin) { setErrors(twin ? ['Diese Frage gibt es schon.'] : res.errors); return; }
    try { await store.saveQuestions([{ ...res.question, sourceType: q?.sourceType ?? 'user-import', createdAt: q?.createdAt ?? now, status: checked ? 'verified' : 'draft', ...(checked ? { verifiedAt: now.slice(0, 10) } : {}) }]); } catch { setErrors(['Die Frage konnte nicht gespeichert werden. Der Browserspeicher ist nicht beschreibbar.']); return; }
    onSaved(checked ? 'Frage gespeichert und spielbar.' : 'Frage als Entwurf gespeichert.');
  };
  const num = f.type === 'number' || f.type === 'estimate';
  return (
    <Dialog title={q ? 'Frage bearbeiten' : 'Neue Frage'} wide onClose={onClose}>
      <form className="editor" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label className="field full"><span>Frage</span><textarea rows={3} value={f.prompt} onChange={up('prompt')} maxLength={400} /></label>
        <label className="field"><span>Typ</span><select value={f.type} onChange={up('type')}>{Object.entries(TYPE_LABEL).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label className="field"><span>Schwierigkeit</span><select value={f.difficulty} onChange={up('difficulty')}>{Object.entries(DIFFICULTY_LABEL).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        {f.type === 'multipleChoice' && <label className="field full"><span>Optionen, eine pro Zeile</span><textarea rows={4} value={f.options} onChange={up('options')} /></label>}
        <label className="field"><span>Richtige Antwort</span><input value={f.correctAnswer} onChange={up('correctAnswer')} inputMode={num ? 'decimal' : 'text'} /></label>
        <label className="field"><span>Kategorie</span><input value={f.category} onChange={up('category')} /></label>
        {f.type === 'text' && <label className="field full"><span>Weitere richtige Antworten, getrennt mit |</span><input value={f.acceptedVariants} onChange={up('acceptedVariants')} /></label>}
        {num && <label className="field"><span>Einheit</span><input value={f.unit} onChange={up('unit')} /></label>}
        {f.type === 'number' && <label className="field"><span>Erlaubte Abweichung</span><input value={f.toleranceAbsolute} onChange={up('toleranceAbsolute')} inputMode="decimal" /></label>}
        <label className="field full"><span>Erklärung zur Lösung (optional)</span><textarea rows={2} value={f.explanation} onChange={up('explanation')} /></label>
        <label className="field"><span>Quelle (optional)</span><input value={f.sourceTitle} onChange={up('sourceTitle')} /></label>
        <label className="field"><span>Adresse der Quelle (optional)</span><input value={f.sourceUrl} onChange={up('sourceUrl')} inputMode="url" /></label>
        <label className="check full"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>Ich habe Frage und Lösung geprüft. Ohne Haken bleibt sie ein Entwurf.</span></label>
        {errors.length > 0 && <ul className="notice full" role="alert">{errors.map((x) => <li key={x}>{x}</li>)}</ul>}
        <div className="actions full"><Button onClick={onClose}>Abbrechen</Button><Button kind="primary" type="submit">Speichern</Button></div>
      </form>
    </Dialog>
  );
}
function Importer({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const { pool } = useApp();
  const [file, setFile] = useState<ParsedFile | null>(null);
  const [map, setMap] = useState<Mapping>({});
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const good = rows?.filter((r) => r.question && !r.duplicate) ?? [];
  const drafts = good.filter((r) => r.question!.sourceType === 'ai-draft').length;
  const load = async (f: File | undefined) => {
    if (!f) return;
    setError(''); setRows(null);
    try { if (f.size > 5_000_000) throw new Error('Die Datei ist größer als 5 MB. Teile sie auf.'); const p = parseFile(f.name, new Uint8Array(await f.arrayBuffer())); setFile(p); setMap(guessMapping(p.columns)); } catch (e) { setFile(null); setError((e as Error).message); }
  };
  const check = async () => {
    abort.current = new AbortController(); setBusy(0);
    try { setRows(await checkRows(file!, map, pool, { signal: abort.current.signal, onProgress: setBusy })); } catch { /* abgebrochen */ }
    setBusy(null);
  };
  const take = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const list = good.map((r) => { const q = r.question!; const ok = checked && q.sourceType !== 'ai-draft'; return { ...q, status: ok ? 'verified' as const : 'draft' as const, ...(ok ? { verifiedAt: q.verifiedAt ?? today } : {}) }; });
    try { await store.saveQuestions(list); onDone(`${list.length} Fragen importiert.`); } catch { setError('Der Import ist fehlgeschlagen, der Browserspeicher ist nicht beschreibbar. Es wurde nichts übernommen.'); }
  };
  return (
    <Dialog title="Fragen importieren" wide onClose={() => { abort.current?.abort(); onClose(); }}>
      {error && <p className="notice" role="alert">{error}</p>}
      {!file && <><p>Wähle eine CSV- oder JSON-Datei. Aus Excel speicherst du sie als „CSV UTF-8“. Mehrere richtige Antworten und Optionen trennst du mit einem senkrechten Strich.</p><label className="field"><span>Datei</span><input type="file" accept=".csv,.json,text/csv,application/json" onChange={(e) => void load(e.target.files?.[0])} /></label></>}
      {file && !rows && (
        <>
          <p>{file.rows.length} Einträge gelesen. Ordne die Spalten zu.</p>
          {file.encodingNote && <p className="notice">{file.encodingNote}</p>}
          <div className="mapping">{FIELDS.map((f) => <label key={f} className="field"><span>{FIELD_LABEL[f]}{f === 'prompt' || f === 'correctAnswer' ? ' (nötig)' : ''}</span><select value={map[f] ?? ''} onChange={(e) => setMap({ ...map, [f]: e.target.value || undefined })}><option value="">Nicht vorhanden</option>{file.columns.map((c) => <option key={c}>{c}</option>)}</select></label>)}</div>
          {busy !== null && <p role="status">Geprüft: {busy} von {file.rows.length}</p>}
          <div className="actions"><Button onClick={() => { if (busy !== null) abort.current?.abort(); else setFile(null); }}>{busy !== null ? 'Prüfung abbrechen' : 'Andere Datei'}</Button><Button kind="primary" disabled={!map.prompt || !map.correctAnswer || busy !== null} onClick={() => void check()}>Einträge prüfen</Button></div>
        </>
      )}
      {rows && (
        <>
          <Rows title={`Bereit zum Import: ${good.length}`} rows={good} />
          <Rows title={`Schon vorhanden: ${rows.filter((r) => r.duplicate).length}`} rows={rows.filter((r) => r.duplicate)} />
          <Rows title={`Fehlerhaft: ${rows.filter((r) => r.errors.length).length}`} rows={rows.filter((r) => r.errors.length)} open />
          {good.length > drafts && <label className="check"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>Ich habe die Fragen geprüft, sie sollen sofort spielbar sein. Ohne Haken werden sie Entwürfe.</span></label>}
          {drafts > 0 && <p className="notice">{drafts} KI-Entwürfe werden immer als Entwurf übernommen und müssen einzeln freigegeben werden.</p>}
          <div className="actions"><Button onClick={() => setRows(null)}>Zurück</Button><Button kind="primary" disabled={!good.length} onClick={() => void take()}>{good.length} Fragen importieren</Button></div>
        </>
      )}
    </Dialog>
  );
}
function Rows({ title, rows, open }: { title: string; rows: ImportRow[]; open?: boolean }) {
  if (!rows.length) return null;
  return <details open={open} className="import-rows"><summary>{title}</summary><ul>{rows.slice(0, 100).map((r) => <li key={r.line}><small>Zeile {r.line}</small> {r.label}{r.question && !r.duplicate ? <b> {formatAnswer(r.question)}</b> : null}{[...r.errors, ...(r.duplicate ? [r.duplicate] : []), ...r.warnings].map((x) => <small key={x} className="issue">{x}</small>)}</li>)}{rows.length > 100 && <li>und {rows.length - 100} weitere</li>}</ul></details>;
}
