import { AreaChart, Area, ResponsiveContainer } from 'recharts';

interface Market {
  id: string; question: string; volume: number; volumeNum?: number;
  oneDayPriceChange?: number; outcomePrices: string[]; conditionId?: string;
}

interface Props {
  markets: Market[];
  getPrice: (m: Market) => number;
  history: Record<string, number[]>;
}

export function LiveTicker({ markets, getPrice, history }: Props) {
  const items = markets.slice(0, 20);

  if (items.length === 0) {
    return (
      <div className="glass-panel p-3 text-center">
        <span className="text-xs text-[var(--text-muted)] exo">Loading ticker data...</span>
      </div>
    );
  }

  return (
    <div className="glass-panel overflow-hidden">
      <div className="relative">
        <div className="ticker-track flex gap-6 py-2.5 px-3 whitespace-nowrap">
          {[...items, ...items].map((m, i) => {
            const price = getPrice(m);
            const change = m.oneDayPriceChange || 0;
            const h = history[m.id] || [];
            const sparkData = h.length > 0
              ? h.map(p => ({ v: p * 100 }))
              : [{ v: price * 100 }, { v: price * 100 }];

            return (
              <div key={`${m.id}-${i}`} className="inline-flex items-center gap-3 text-xs shrink-0">
                <span className={`orbitron font-bold ${price >= 0.5 ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>
                  {(price * 100).toFixed(0)}%
                </span>
                <span className={`text-[10px] ${change >= 0 ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>
                  {change >= 0 ? '+' : ''}{change.toFixed(1)}%
                </span>
                <span className="text-[var(--text-secondary)] max-w-[180px] truncate">
                  {m.question}
                </span>
                <span className="w-12 h-6">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={sparkData}>
                      <Area type="monotone" dataKey="v" stroke={price >= 0.5 ? '#10B981' : '#EF4444'} fill="none" strokeWidth={1.5} dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--gold)] animate-pulse" />
              </div>
            );
          })}
        </div>
        <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[var(--bg-base)] to-transparent pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[var(--bg-base)] to-transparent pointer-events-none" />
      </div>
    </div>
  );
}
