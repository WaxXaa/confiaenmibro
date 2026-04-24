import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Zap, Activity } from 'lucide-react';

interface SidebarProps {
  onMarketSelect?: (marketId: string) => void;
}

export function Sidebar({ onMarketSelect }: SidebarProps) {
  const [topGainers] = useState([
    { id: '1', symbol: 'BTC', price: 0.72, change: 12.5 },
    { id: '2', symbol: 'ETH', price: 0.65, change: 8.3 },
    { id: '3', symbol: 'SOL', price: 0.45, change: 5.2 },
  ]);
  
  const [topLosers] = useState([
    { id: '4', symbol: 'DOGE', price: 0.28, change: -7.1 },
    { id: '5', symbol: 'ADA', price: 0.35, change: -4.2 },
  ]);

  return (
    <aside className="w-72 border-l border-terminal-border bg-terminal-surface p-4 flex flex-col gap-6">
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-2">
          <TrendingUp className="w-3 h-3 text-accent-green" />
          Top Gainers
        </h3>
        <div className="space-y-1">
          {topGainers.map((item) => (
            <button
              key={item.id}
              onClick={() => onMarketSelect?.(item.id)}
              className="w-full flex justify-between items-center p-2 rounded hover:bg-terminal-border transition-colors text-left"
            >
              <span className="text-sm font-medium">{item.symbol}</span>
              <div className="flex items-center gap-2">
                <span className="text-sm">{(item.price * 100).toFixed(0)}%</span>
                <span className="text-xs text-accent-green">+{item.change}%</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-2">
          <TrendingDown className="w-3 h-3 text-accent-red" />
          Top Losers
        </h3>
        <div className="space-y-1">
          {topLosers.map((item) => (
            <button
              key={item.id}
              onClick={() => onMarketSelect?.(item.id)}
              className="w-full flex justify-between items-center p-2 rounded hover:bg-terminal-border transition-colors text-left"
            >
              <span className="text-sm font-medium">{item.symbol}</span>
              <div className="flex items-center gap-2">
                <span className="text-sm">{(item.price * 100).toFixed(0)}%</span>
                <span className="text-xs text-accent-red">{item.change}%</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-2">
          <Activity className="w-3 h-3 text-accent-blue" />
          Market Stats
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 bg-terminal-bg rounded">
            <div className="text-xs text-terminal-muted">Volume 24h</div>
            <div className="text-sm font-medium">$12.4M</div>
          </div>
          <div className="p-2 bg-terminal-bg rounded">
            <div className="text-xs text-terminal-muted">Markets</div>
            <div className="text-sm font-medium">1,247</div>
          </div>
          <div className="p-2 bg-terminal-bg rounded">
            <div className="text-xs text-terminal-muted">Open Interest</div>
            <div className="text-sm font-medium">$8.2M</div>
          </div>
          <div className="p-2 bg-terminal-bg rounded">
            <div className="text-xs text-terminal-muted">Traders</div>
            <div className="text-sm font-medium">5,891</div>
          </div>
        </div>
      </div>

      <div className="space-y-3 flex-1">
        <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-2">
          <Zap className="w-3 h-3 text-accent-yellow" />
          Quick Actions
        </h3>
        <div className="space-y-1">
          {['Add to Watchlist', 'Create Alert', 'View Details', 'Export Data'].map((action) => (
            <button
              key={action}
              className="w-full text-left px-3 py-2 text-sm text-terminal-muted hover:text-terminal-text hover:bg-terminal-border rounded transition-colors"
            >
              {action}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}