import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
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

/** Natives <dialog>: Der Browser hält den Fokus im Dialog und gibt ihn danach zurück. */
export function Dialog({ title, onClose, children, wide, closable = true }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; closable?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    const before = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    return () => { d?.close(); if (before?.isConnected) before.focus(); };
  }, []);
  return (
    <dialog ref={ref} className={wide ? 'dialog wide' : 'dialog'} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); if (closable) onClose(); }}>
      <header><h2 id={id} tabIndex={-1}>{title}</h2>{closable && <IconButton label="Schließen" icon="close" onClick={onClose} />}</header>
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
