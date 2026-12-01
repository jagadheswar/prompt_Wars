import type { ReactNode } from 'react';

export function Panel({ title, subtitle, action, children, className = '', bodyClassName = '' }: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`rounded-xl border border-slate-700/70 bg-ink-800/80 shadow-lg shadow-black/20 ${className}`}>
      <header className="flex items-center justify-between gap-2 border-b border-slate-700/60 px-3 py-2">
        <div className="min-w-0">
          <h2 className="truncate text-xs font-bold uppercase tracking-[0.14em] text-cyan-300">{title}</h2>
          {subtitle && <p className="truncate text-[10px] text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className={`p-3 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function Slider({ label, value, min, max, step = 1, unit = '', onChange, hint }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  hint?: string;
}) {
  const id = `slider-${label.replace(/\W/g, '-')}`;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[11px] font-medium text-slate-300">{label}</label>
        <span className="font-mono text-[11px] text-cyan-300">{value}{unit}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
      />
      {hint && <p className="text-[9px] leading-tight text-slate-500">{hint}</p>}
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = `toggle-${label.replace(/\W/g, '-')}`;
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-700/50 bg-slate-900/40 px-2 py-1.5 text-[11px] text-slate-300 hover:border-cyan-500/50">
      <span className="truncate">{label}</span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 shrink-0 accent-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
      />
    </label>
  );
}

export function NumberField({ label, value, min, max, step, onChange, unit }: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (v: number) => void;
  unit?: string;
}) {
  const id = `num-${label.replace(/\W/g, '-')}`;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-[11px] font-medium text-slate-300">{label}</label>
      <div className="flex items-center rounded-md border border-slate-700 bg-slate-900/70 focus-within:border-cyan-400">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, Number(e.target.value))))}
          className="w-full bg-transparent px-2 py-1 font-mono text-[11px] text-slate-100 outline-none"
        />
        {unit && <span className="pr-2 text-[9px] text-slate-500">{unit}</span>}
      </div>
    </div>
  );
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'green' | 'amber' | 'red' | 'cyan' }) {
  const tones = {
    slate: 'border-slate-600 bg-slate-700/40 text-slate-300',
    green: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300',
    amber: 'border-amber-500/50 bg-amber-500/10 text-amber-300',
    red: 'border-red-500/50 bg-red-500/10 text-red-300',
    cyan: 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300',
  };
  return <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide ${tones[tone]}`}>{children}</span>;
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="flex min-h-[90px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-900/30 p-4 text-center">
      <div className="h-6 w-6 rounded-full border-2 border-dashed border-slate-600" />
      <p className="max-w-xs text-[11px] text-slate-500">{text}</p>
    </div>
  );
}

export function Stat({ label, value, tone = 'text-slate-100' }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-2">
      <div className="text-[9px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`font-mono text-sm font-semibold ${tone}`}>{value}</div>
    </div>
  );
}
