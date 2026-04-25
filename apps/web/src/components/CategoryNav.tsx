const CATEGORIES = [
  { id: 'all', label: 'ALL MARKETS', icon: '◉', color: 'var(--gold)' },
  { id: 'politics', label: 'POLITICS', icon: '⚡', color: 'var(--red)' },
  { id: 'sports', label: 'SPORTS', icon: '◈', color: 'var(--blue)' },
  { id: 'crypto', label: 'CRYPTO', icon: '₿', color: 'var(--gold)' },
  { id: 'macro', label: 'MACRO', icon: '⟐', color: 'var(--purple)' },
  { id: 'entertainment', label: 'ENTERTAINMENT', icon: '⬡', color: 'var(--cyan)' },
  { id: 'science', label: 'SCIENCE', icon: '✦', color: 'var(--green)' },
] as const;

interface Props {
  active: string;
  onChange: (cat: string) => void;
}

export function CategoryNav({ active, onChange }: Props) {
  return (
    <div className="glass-panel p-3">
      <div className="text-[10px] orbitron tracking-widest text-[var(--text-muted)] mb-3">CATEGORIES</div>
      <div className="space-y-0.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onChange(cat.id)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-all duration-200 group ${
              active === cat.id
                ? 'bg-[var(--gold)]/10 text-[var(--gold)] border border-[var(--gold)]/20'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-highlight)] border border-transparent'
            }`}
          >
            <span className="text-sm">{cat.icon}</span>
            <span className="orbitron tracking-wider text-[11px]">{cat.label}</span>
            {active === cat.id && (
              <span
                className="ml-auto w-1 h-1 rounded-full animate-pulse"
                style={{ backgroundColor: cat.color }}
              />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
