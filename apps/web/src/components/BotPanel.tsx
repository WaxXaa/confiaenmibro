import { useState, useEffect } from 'react';

interface Strategy {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  isPaper: boolean;
  totalTrades: number;
  totalPnl: number;
  winRate: number;
  config: any;
}

interface Props {
  token: string;
}

const STRATEGY_TYPES = [
  { id: 'arbitrage', name: 'Arbitrage', desc: 'YES+NO < $1 → profit guaranteed' },
  { id: 'momentum', name: 'Momentum', desc: 'Follow strong price moves' },
  { id: 'value', name: 'Value Betting', desc: 'Order book imbalance detection' },
];

export function BotPanel({ token }: Props) {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [status, setStatus] = useState<any>({});
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('arbitrage');
  const [newPaper, setNewPaper] = useState(true);

  const API = 'http://localhost:3001';
  const headers = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  });

  const fetchData = async () => {
    try {
      const [stratRes, statusRes] = await Promise.all([
        fetch(`${API}/bot/strategies`, { headers: headers() }),
        fetch(`${API}/bot/status`, { headers: headers() }),
      ]);
      if (stratRes.ok) setStrategies(await stratRes.json());
      if (statusRes.ok) setStatus(await statusRes.json());
    } catch {}
  };

  useEffect(() => { fetchData(); }, [token]);

  const createStrategy = async () => {
    await fetch(`${API}/bot/strategies`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ name: newName || `${newType}_${Date.now()}`, type: newType, isPaper: newPaper }),
    });
    setShowCreate(false);
    setNewName('');
    fetchData();
  };

  const toggleStrategy = async (id: string, isActive: boolean) => {
    await fetch(`${API}/bot/strategies/${id}`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({ isActive: !isActive }),
    });
    fetchData();
  };

  const deleteStrategy = async (id: string) => {
    await fetch(`${API}/bot/strategies/${id}`, {
      method: 'DELETE',
      headers: headers(),
    });
    fetchData();
  };

  const startBot = async () => {
    await fetch(`${API}/bot/start`, { method: 'POST', headers: headers() });
    fetchData();
  };

  const stopBot = async () => {
    await fetch(`${API}/bot/stop`, { method: 'POST', headers: headers() });
    fetchData();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-terminal-muted">BOT ENGINE</h3>
        <div className="flex gap-2">
          <button
            onClick={status?.running ? stopBot : startBot}
            className={`px-3 py-1 rounded text-xs font-bold ${
              status?.running
                ? 'bg-accent-red/20 text-accent-red border border-accent-red/50'
                : 'bg-accent-green/20 text-accent-green border border-accent-green/50'
            }`}
          >
            {status?.running ? 'STOP' : 'START'}
          </button>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="px-3 py-1 rounded text-xs font-bold bg-accent-blue/20 text-accent-blue border border-accent-blue/50"
          >
            + NEW
          </button>
        </div>
      </div>

      {status?.riskStats && (
        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="bg-terminal-bg p-2 rounded">
            <div className="text-terminal-muted">Equity</div>
            <div className="font-bold text-white">${status.riskStats.currentEquity?.toFixed(0)}</div>
          </div>
          <div className="bg-terminal-bg p-2 rounded">
            <div className="text-terminal-muted">Exposure</div>
            <div className="font-bold text-accent-blue">${status.riskStats.totalExposure?.toFixed(0)}</div>
          </div>
          <div className="bg-terminal-bg p-2 rounded">
            <div className="text-terminal-muted">Positions</div>
            <div className="font-bold text-accent-green">{status.riskStats.openPositions}</div>
          </div>
          <div className="bg-terminal-bg p-2 rounded">
            <div className="text-terminal-muted">Drawdown</div>
            <div className="font-bold text-accent-red">{status.riskStats.drawdownPct?.toFixed(1)}%</div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="bg-terminal-bg border border-terminal-border rounded p-3 space-y-2">
          <input
            type="text"
            placeholder="Strategy name"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="w-full bg-terminal-surface border border-terminal-border rounded p-1.5 text-white text-xs"
          />
          <select
            value={newType}
            onChange={e => setNewType(e.target.value)}
            className="w-full bg-terminal-surface border border-terminal-border rounded p-1.5 text-white text-xs"
          >
            {STRATEGY_TYPES.map(s => (
              <option key={s.id} value={s.id}>{s.name} - {s.desc}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs text-terminal-muted">
            <input
              type="checkbox"
              checked={newPaper}
              onChange={e => setNewPaper(e.target.checked)}
              className="bg-terminal-surface border-terminal-border"
            />
            Paper trading (simulate without real funds)
          </label>
          <button
            onClick={createStrategy}
            className="w-full py-1.5 bg-accent-blue text-terminal-bg text-xs font-bold rounded hover:bg-blue-600"
          >
            CREATE STRATEGY
          </button>
        </div>
      )}

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {strategies.map((s: Strategy) => (
          <div key={s.id} className="bg-terminal-bg border border-terminal-border rounded p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`w-1.5 h-1.5 rounded-full ${s.isActive ? 'bg-accent-green animate-pulse' : 'bg-terminal-muted'}`} />
                  <span className="text-sm font-medium text-white">{s.name}</span>
                  <span className="text-xs text-terminal-muted uppercase">{s.type}</span>
                  {s.isPaper && <span className="text-xs text-accent-blue bg-accent-blue/10 px-1 rounded">PAPER</span>}
                </div>
                <div className="flex gap-3 text-xs text-terminal-muted mt-1">
                  <span>Trades: {s.totalTrades}</span>
                  <span className={s.totalPnl >= 0 ? 'text-accent-green' : 'text-accent-red'}>
                    PnL: ${s.totalPnl?.toFixed(2)}
                  </span>
                  <span>Win: {(s.winRate * 100)?.toFixed(0)}%</span>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => toggleStrategy(s.id, s.isActive)}
                  className={`px-2 py-1 rounded text-xs ${
                    s.isActive ? 'bg-accent-red/10 text-accent-red' : 'bg-accent-green/10 text-accent-green'
                  }`}
                >
                  {s.isActive ? 'PAUSE' : 'START'}
                </button>
                <button
                  onClick={() => deleteStrategy(s.id)}
                  className="px-2 py-1 rounded text-xs bg-terminal-surface text-terminal-muted hover:text-accent-red"
                >
                  X
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
