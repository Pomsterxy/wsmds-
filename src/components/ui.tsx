import { useEffect, useId, useRef, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'secondary' | 'quiet' | 'danger'; icon?: IconName };
/** Der zweite Klick eines Doppelklicks wird ignoriert, damit kein Schritt übersprungen wird. */
export function Button({ kind = 'secondary', icon, className = '', onClick, children, type = 'button', ...rest }: BtnProps) {
  return (
    <button type={type} className={`btn btn-${kind} ${className}`} onClick={(e) => { if (e.detail > 1) { if (type === 'submit') e.preventDefault(); return; } onClick?.(e); }} {...rest}>
      {icon && <Icon name={icon} />}{children && <span>{children}</span>}
    </button>
  );
}
export function IconButton({ label, icon, ...rest }: { label: string; icon: IconName } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="icon-btn" aria-label={label} title={label} {...rest}><Icon name={icon} /></button>;
}

const SHEET = matchMedia('(max-width: 599px) and (orientation: portrait)');
/** Tippen neben den Dialog. Der Rand des <dialog> selbst zählt nicht. */
const isOutside = (e: { clientX: number; clientY: number }, d: HTMLElement) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
/** Natives <dialog>: Der Browser hält den Fokus im Dialog und gibt ihn danach zurück. */
export function Dialog({ title, onClose, children, wide, closable = true }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; closable?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const outside = useRef(false);
  useEffect(() => {
    const d = ref.current;
    const before = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    return () => { d?.close(); if (before?.isConnected) before.focus(); };
  }, []);
  // Am Telefon liegt der Dialog als Blatt unten. Wer den Kopf weit genug nach unten zieht, schließt ihn.
  const from = useRef<number | null>(null);
  const pull = (y: number) => ref.current?.style.setProperty('--pull', `${y}px`);
  const drop = (e: PointerEvent<HTMLElement>) => { if (from.current === null) return; const y = e.clientY - from.current; from.current = null; pull(0); if (e.type === 'pointerup' && y > 90) onClose(); };
  return (
    <dialog ref={ref} className={wide ? 'dialog wide' : 'dialog'} data-fixed={!closable} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); if (closable) onClose(); }}
      onPointerDown={(e) => { outside.current = e.target === ref.current && isOutside(e, ref.current); }} onClick={(e) => { if (closable && outside.current && e.target === ref.current && isOutside(e, ref.current)) onClose(); }}>
      <header onPointerDown={(e) => { if (!closable || !SHEET.matches || (e.target as Element).closest('button')) return; from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (from.current !== null) pull(Math.max(0, e.clientY - from.current)); }} onPointerUp={drop} onPointerCancel={drop}><h2 id={id} tabIndex={-1}>{title}</h2>{closable && <IconButton label="Schließen" icon="close" onClick={onClose} />}</header>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="row switch-row">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
export function Slider({ label, value, min, max, step = 0.05, onChange, format }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="row slider-row">
      <span>{label}</span><output>{format(value)}</output>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={format(value)} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
export function Choice<T extends string | number | null>({ label, value, options, onChange, hint, disabled }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; hint?: string; disabled?: boolean }) {
  const name = useId();
  return (
    <fieldset className="choice" disabled={disabled}>
      <legend>{label}</legend>
      <div className="segments">
        {options.map(([v, text]) => (
          <label key={String(v)}><input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} /><span>{text}</span></label>
        ))}
      </div>
      {hint && <small>{hint}</small>}
    </fieldset>
  );
}
export function Page({ title, onBack, children, actions }: { title: string; onBack: () => void; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page">
      <header className="page-head"><IconButton label="Zurück" icon="back" onClick={onBack} /><h1>{title}</h1>{actions && <div className="page-actions">{actions}</div>}</header>
      <main>{children}</main>
    </div>
  );
}
