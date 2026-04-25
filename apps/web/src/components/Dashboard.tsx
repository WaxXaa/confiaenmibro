import { useState, useEffect, useRef, useMemo } from 'react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { AuthPanel } from './AuthPanel';
import { TradingPanel } from './TradingPanel';
import { BotPanel } from './BotPanel';
import { LiveTicker } from './LiveTicker';
import { NewsFeed } from './NewsFeed';
import { CategoryNav } from './CategoryNav';

const CATEGORIES = ['all', 'politics', 'sports', 'crypto', 'macro', 'entertainment', 'science'] as const;
type Cat = typeof CATEGORIES[number];

interface Market {
  id: string; question: string; conditionId?: string; slug?: string;
  volume: number; volumeNum?: number; openInterest: number;
  liquidity?: string; liquidityNum?: number;
  outcomePrices: string[]; tags: string[]; endsAt?: string; endDate?: string;
  active?: boolean; closed?: boolean; oneDayPriceChange?: number;
  clobTokenIds?: string[]; image?: string; description?: string;
  groupItemTitle?: string;
}

interface PriceSnapshot { id: string; price: number; direction: 'up' | 'down' | null; }

export function Dashboard() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
  const [livePrices, setLivePrices] = useState<Map<string, PriceSnapshot>>(new Map());
  const [wsConnected, setWsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [totalVolume, setTotalVolume] = useState(0);
  const [totalMarkets, setTotalMarkets] = useState(0);
  const [category, setCategory] = useState<Cat>('all');
  const [priceHistory, setPriceHistory] = useState<Record<string, number[]>>({});
  const [sortBy, setSortBy] = useState<'volume' | 'change' | 'newest'>('volume');

  const [authToken, setAuthToken] = useState(localStorage.getItem('cib_token') || '');
  const [authAddress, setAuthAddress] = useState('');
  const [authMode, setAuthMode] = useState<'paper' | 'live'>(
    (localStorage.getItem('cib_mode') as 'paper' | 'live') || 'paper',
  );

  const [wallet, setWallet] = useState<{connected: boolean; address: string | null; balance: string | null}>({
    connected: false, address: null, balance: null,
  });

  const [bankroll, setBankroll] = useState(1000);
  const [riskPercent, setRiskPercent] = useState(2);
  const [showAuth, setShowAuth] = useState(false);
  const [showBot, setShowBot] = useState(false);
  const [newsCount, setNewsCount] = useState(3);

  const wsRef = useRef<WebSocket | null>(null);
  const priceRef = useRef<Map<string, number>>(new Map());

  const [tick, setTick] = useState(0);

  useEffect(() => {
    const i = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => { fetchMarkets(); const i = setInterval(fetchMarkets, 2500); return () => clearInterval(i); }, []);
  useEffect(() => { connectWS(); return () => { wsRef.current?.close(); }; }, []);
  useEffect(() => { checkWalletConnection(); }, []);

  const connectWallet = async () => {
    try {
      if (!(window as any).ethereum) { alert('Install MetaMask!'); return; }
      const accounts = await (window as any).ethereum.request({ method: 'eth_requestAccounts' });
      if (accounts.length > 0) {
        const address = accounts[0];
        const balance = await (window as any).ethereum.request({ method: 'eth_getBalance', params: [address, 'latest'] });
        const ethBalance = parseInt(balance, 16) / 1e18;
        setWallet({ connected: true, address, balance: ethBalance.toFixed(4) });
      }
    } catch (err) { console.error('Wallet connect error:', err); }
  };

  const checkWalletConnection = async () => {
    try {
      if ((window as any).ethereum) {
        const accounts = await (window as any).ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          const address = accounts[0];
          const balance = await (window as any).ethereum.request({ method: 'eth_getBalance', params: [address, 'latest'] });
          setWallet({ connected: true, address, balance: (parseInt(balance,16)/1e18).toFixed(4) });
        }
      }
    } catch {}
  };

  const disconnectWallet = () => { setWallet({ connected: false, address: null, balance: null }); };

  const connectWS = () => {
    try {
      const ws = new WebSocket('wss://ws-live-data.polymarket.com');
      ws.onopen = () => setWsConnected(true);
      ws.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data);
          if (d.price !== undefined) {
            const id = d.asset_id || d.assetId || d.market;
            if (!id) return;
            const prev = priceRef.current.get(id);
            const dir = prev != null ? (d.price > prev ? 'up' : d.price < prev ? 'down' : null) : null;
            priceRef.current.set(id, d.price);
            setLivePrices(prev => {
              const next = new Map(prev);
              next.set(id, { id, price: d.price, direction: dir });
              return next;
            });
            setLastUpdate(new Date());
          }
        } catch {}
      };
      ws.onclose = () => { setWsConnected(false); setTimeout(connectWS, 2000); };
      ws.onerror = () => setWsConnected(false);
      wsRef.current = ws;
    } catch {}
  };

  const fetchMarkets = async () => {
    try {
      const res = await fetch('http://localhost:3001/markets?limit=60');
      if (!res.ok) throw new Error('API error');
      const data: Market[] = await res.json();
      const active = Array.isArray(data) ? data.filter(m => m.active !== false && m.closed !== true) : [];
      setMarkets(active);
      setTotalMarkets(active.length);
      const vol = active.reduce((s, m) => s + (m.volumeNum || m.volume || 0), 0);
      setTotalVolume(vol);
      active.forEach(m => {
        const p = getPrice(m);
        setPriceHistory(prev => {
          const h = prev[m.id] || [];
          return { ...prev, [m.id]: [...h, p].slice(-25) };
        });
      });
    } catch {} finally { setLoading(false); }
  };

  const getPrice = (m: Market): number => {
    const live = livePrices.get(m.conditionId || m.id);
    if (live) return live.price;
    const prices = m.outcomePrices;
    if (!prices) return 0.5;
    let val = Array.isArray(prices) ? prices[0] : prices;
    if (typeof val === 'string') {
      try { val = JSON.parse(val); if (Array.isArray(val)) val = val[0]; } catch {}
    }
    const num = parseFloat(String(val));
    return isNaN(num) ? 0.5 : num;
  };

  const formatVol = (v: number) => {
    if (!v) return '$0';
    if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
    return `$${v >= 0.01 ? v.toFixed(0) : v.toFixed(2)}`;
  };

  const formatNum = (n: number) => {
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return n.toFixed(0);
  };

  const filtered = useMemo(() => {
    let list = [...markets];
    if (category !== 'all') list = list.filter(m => m.tags?.some(t => t.toLowerCase().includes(category.toLowerCase())) || m.question?.toLowerCase().includes(category.toLowerCase()));
    if (sortBy === 'volume') list.sort((a, b) => (b.volumeNum || b.volume || 0) - (a.volumeNum || a.volume || 0));
    else if (sortBy === 'change') list.sort((a, b) => (b.oneDayPriceChange || 0) - (a.oneDayPriceChange || 0));
    else list.sort((a, b) => new Date(b.endsAt || b.endDate || 0).getTime() - new Date(a.endsAt || a.endDate || 0).getTime());
    return list.slice(0, 24);
  }, [markets, category, sortBy]);

  const topMovers = useMemo(() => {
    return [...markets]
      .filter(m => m.active !== false && m.closed !== true)
      .sort((a, b) => Math.abs(b.oneDayPriceChange || 0) - Math.abs(a.oneDayPriceChange || 0))
      .slice(0, 16);
  }, [markets]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-deep)]">
        <div className="text-center space-y-4">
          <div className="text-5xl orbitron font-black text-[var(--gold)] animate-pulse">CIB</div>
          <div className="text-[var(--text-muted)] exo">Loading Polymarket data...</div>
          <div className="w-48 h-1 mx-auto bg-[var(--bg-highlight)] rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[var(--gold)] via-[var(--purple)] to-[var(--cyan)] animate-shimmer w-full rounded-full" style={{backgroundSize:'200% 100%'}} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-deep)]">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-panel mx-3 mt-3 px-4 py-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--gold)] to-[var(--gold-dim)] flex items-center justify-center orbitron font-black text-sm text-[var(--bg-deep)]">CIB</div>
              <div>
                <div className="text-sm orbitron font-bold text-[var(--gold)] tracking-wide">CONFIAENMIBRO</div>
                <div className="text-[10px] text-[var(--text-muted)] tracking-widest uppercase">polymarket pro</div>
              </div>
            </div>

            {authToken && (
              <button
                onClick={() => { const m = authMode === 'paper' ? 'live' : 'paper'; setAuthMode(m); localStorage.setItem('cib_mode', m); }}
                className={`px-3 py-1.5 rounded-lg text-[11px] orbitron font-bold tracking-wider border transition-all duration-200 ${
                  authMode === 'paper'
                    ? 'bg-[var(--purple)]/10 text-[var(--purple-bright)] border-[var(--purple)]/30 hover:bg-[var(--purple)]/20'
                    : 'bg-[var(--green)]/10 text-[var(--green)] border-[var(--green)]/30 hover:bg-[var(--green)]/20'
                }`}
              >
                {authMode === 'PAPER' ? 'PAPER $200' : 'LIVE WALLET'}
              </button>
            )}

            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] orbitron tracking-wider ${
              wsConnected ? 'text-[var(--green)]' : 'text-[var(--text-muted)]'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-[var(--green)] animate-pulse' : 'bg-[var(--text-muted)]'}`} />
              {wsConnected ? 'LIVE' : 'OFFLINE'}
            </div>

            {lastUpdate && (
              <span className="text-[10px] text-[var(--text-muted)] orbitron tracking-wider hidden sm:inline">
                {lastUpdate.toLocaleTimeString()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-4 text-xs">
              <div>
                <span className="text-[var(--text-muted)]">Vol </span>
                <span className="orbitron font-bold text-[var(--gold)]">{formatVol(totalVolume)}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Mkts </span>
                <span className="orbitron font-bold text-[var(--text-primary)]">{formatNum(totalMarkets)}</span>
              </div>
            </div>

            {wallet.connected ? (
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg text-[11px] orbitron tracking-wider bg-[var(--green)]/10 text-[var(--green)] border border-[var(--green)]/30">
                  {wallet.address!.slice(0,6)}...{wallet.address!.slice(-4)}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] hidden sm:inline">{wallet.balance} ETH</span>
                <button onClick={disconnectWallet} className="text-[10px] text-[var(--text-muted)] hover:text-[var(--red)] px-1">X</button>
              </div>
            ) : (
              <button onClick={connectWallet} className="px-3 py-1.5 rounded-lg text-[11px] orbitron font-bold tracking-wider bg-[var(--gold)] text-[var(--bg-deep)] hover:bg-[var(--gold-bright)] transition-all duration-200">
                CONNECT WALLET
              </button>
            )}

            {authToken ? (
              <div className="flex items-center gap-2">
                <button onClick={() => { const m = authMode === 'paper' ? 'live' : 'paper'; setAuthMode(m); localStorage.setItem('cib_mode', m); }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] orbitron font-bold tracking-wider border transition-all duration-200 ${
                    authMode === 'paper'
                      ? 'bg-[var(--purple)]/10 text-[var(--purple-bright)] border-[var(--purple)]/30'
                      : 'bg-[var(--green)]/10 text-[var(--green)] border-[var(--green)]/30'
                  }`}>
                  {authMode === 'paper' ? 'PAPER $200' : 'LIVE'}
                </button>
                <span className="text-[10px] text-[var(--text-secondary)] hidden sm:inline">{authAddress.slice(0,4)}..{authAddress.slice(-3)}</span>
                <button onClick={() => { setAuthToken(''); setAuthAddress(''); setAuthMode('paper'); localStorage.removeItem('cib_token'); localStorage.removeItem('cib_mode'); }}
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--red)] px-1">X</button>
              </div>
            ) : (
              <button onClick={() => setShowAuth(true)} className="px-3 py-1.5 rounded-lg text-[11px] orbitron font-bold tracking-wider border border-[var(--gold)]/40 text-[var(--gold)] hover:bg-[var(--gold)]/10 transition-all duration-200">
                SIGN IN
              </button>
            )}

            <button onClick={() => setShowBot(!showBot)} className={`px-3 py-1.5 rounded-lg text-[11px] orbitron font-bold tracking-wider border border-[var(--purple)]/30 transition-all duration-200 ${showBot ? 'bg-[var(--purple)]/20 text-[var(--purple-bright)]' : 'bg-[var(--purple)]/10 text-[var(--purple-bright)] hover:bg-[var(--purple)]/20'}`}>
              BOT
            </button>
          </div>
        </div>
      </header>

      {/* Auth Panel - shown when SIGN IN clicked */}
      {showAuth && !authToken && (
        <div className="mx-3 mt-2 glass-panel p-4 animate-in">
          <div className="flex justify-end mb-2">
            <button onClick={() => setShowAuth(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-lg">&times;</button>
          </div>
          <AuthPanel
            onLogin={(t, a, m) => { setAuthToken(t); setAuthAddress(a); setAuthMode(m); setShowAuth(false); }}
            onLogout={() => { setAuthToken(''); setAuthAddress(''); setAuthMode('paper'); setShowAuth(false); }}
            token={authToken} address={authAddress} mode={authMode}
          />
        </div>
      )}

      {/* Quick Paper login for first-time users */}
      {!authToken && !showAuth && (
        <div className="mx-3 mt-2 glass-panel p-3 animate-in">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <span className="text-xs text-[var(--text-muted)]">Quick start with simulated funds </span>
              <span className="orbitron font-bold text-[var(--gold)] text-sm">$200 USDC</span>
              <span className="text-xs text-[var(--text-muted)]"> — Paper trading mode</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  try {
                    const res = await fetch('http://localhost:3001/auth/paper-login', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
                    if (res.ok) {
                      const { token, user } = await res.json();
                      localStorage.setItem('cib_token', token);
                      localStorage.setItem('cib_mode', 'paper');
                      setAuthToken(token);
                      setAuthAddress(user?.address || '0xDEMO...0000');
                      setAuthMode('paper');
                    }
                  } catch {}
                }}
                className="px-4 py-2 rounded-lg text-xs orbitron font-bold tracking-wider bg-gradient-to-r from-[var(--purple)] to-[var(--cyan)] text-white hover:opacity-90 transition-opacity"
              >
                START PAPER TRADING
              </button>
              <button onClick={() => setShowAuth(true)} className="px-4 py-2 rounded-lg text-xs orbitron font-bold tracking-wider border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--gold)]/40 hover:text-[var(--gold)] transition-all duration-200">
                SIGN IN WITH WALLET
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logged in info bar */}
      {authToken && (
        <div className="mx-3 mt-2 glass-panel p-2 flex items-center gap-4 text-xs">
          <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${authMode === 'paper' ? 'bg-[var(--purple)]' : 'bg-[var(--green)]'}`} />
          <span className="text-[var(--text-muted)]">Mode:</span>
          <span className={`orbitron font-bold tracking-wider ${authMode === 'paper' ? 'text-[var(--purple-bright)]' : 'text-[var(--green)]'}`}>
            {authMode === 'paper' ? 'PAPER TRADING' : 'LIVE TRADING'}
          </span>
          {authMode === 'paper' && <span className="text-[var(--text-muted)]">Balance: <span className="text-[var(--gold)] font-bold orbitron">$200.00 USDC</span></span>}
          <span className="text-[var(--text-muted)] ml-auto">Click a market card to trade</span>
        </div>
      )}

      {/* Bot Panel */}
      {showBot && authToken && (
        <div className="mx-3 mt-2 glass-panel p-4 animate-in">
          <div className="flex justify-end mb-2">
            <button onClick={() => setShowBot(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-lg">&times;</button>
          </div>
          <BotPanel token={authToken} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-col lg:flex-row gap-3 p-3">
        {/* Left Sidebar */}
        <aside className="lg:w-64 shrink-0 space-y-3">
          <CategoryNav active={category} onChange={setCategory} />

          <div className="glass-panel p-3 space-y-2">
            <div className="text-[10px] orbitron tracking-widest text-[var(--text-muted)]">SORT BY</div>
            {(['volume', 'change', 'newest'] as const).map(s => (
              <button key={s} onClick={() => setSortBy(s)} className={`w-full text-left px-2 py-1.5 rounded text-xs transition-all duration-200 ${sortBy === s ? 'bg-[var(--gold)]/10 text-[var(--gold)] border border-[var(--gold)]/20' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-highlight)]'}`}>
                {s === 'volume' ? 'Volume' : s === 'change' ? '24h Change' : 'Newest'}
              </button>
            ))}
          </div>

          <div className="glass-panel p-3">
            <div className="text-[10px] orbitron tracking-widest text-[var(--text-muted)] mb-2">POSITION SIZE</div>
            <div className="flex items-center gap-2 text-xs">
              <input type="number" value={bankroll} onChange={e => setBankroll(+e.target.value)} className="w-16 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded px-2 py-1 text-right text-[var(--text-primary)] text-xs" />
              <span className="text-[var(--text-muted)]">@</span>
              <input type="number" value={riskPercent} onChange={e => setRiskPercent(+e.target.value)} className="w-12 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded px-1 py-1 text-center text-[var(--text-primary)] text-xs" />
              <span className="text-[var(--text-muted)]">%</span>
            </div>
          </div>
        </aside>

        {/* Main area */}
        <main className="flex-1 min-w-0 space-y-3">
          {/* Live Ticker */}
          <LiveTicker markets={topMovers} getPrice={getPrice} history={priceHistory} />

          {/* Market Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {filtered.map((m, i) => (
              <MarketCard
                key={m.id}
                market={m}
                rank={i + 1}
                price={getPrice(m)}
                liveSnap={livePrices.get(m.conditionId || m.id)}
                history={priceHistory[m.id] || []}
                bankroll={bankroll}
                riskPercent={riskPercent}
                onClick={() => setSelectedMarket(m)}
              />
            ))}
          </div>
        </main>

        {/* Right sidebar */}
        <aside className="lg:w-72 shrink-0 space-y-3">
          <NewsFeed limit={newsCount} onMore={() => setNewsCount(n => n + 3)} />
        </aside>
      </div>

      {/* Detail Modal */}
      {selectedMarket && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-[100] p-4 pt-16 overflow-auto" onClick={() => setSelectedMarket(null)}>
          <div className="glass-panel-highlight w-full max-w-4xl p-6 animate-in" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-[10px] orbitron tracking-widest text-[var(--gold)] mb-1">
                  {selectedMarket.tags?.[0]?.toUpperCase() || 'MARKET'} {selectedMarket.groupItemTitle ? ` / ${selectedMarket.groupItemTitle}` : ''}
                </div>
                <h2 className="text-lg font-semibold exo leading-snug">{selectedMarket.question}</h2>
                <div className="flex gap-3 mt-2 text-xs text-[var(--text-muted)]">
                  <span>Vol {formatVol(selectedMarket.volumeNum || selectedMarket.volume || 0)}</span>
                  <span>OI {formatNum(selectedMarket.openInterest || 0)}</span>
                  {selectedMarket.endsAt && <span>Ends {new Date(selectedMarket.endsAt).toLocaleDateString()}</span>}
                </div>
              </div>
              <button onClick={() => setSelectedMarket(null)} className="text-2xl text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">&times;</button>
            </div>

            {/* Price display */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-[var(--bg-surface)] rounded-xl p-5 text-center border border-[var(--border-subtle)]">
                <div className="text-[10px] orbitron tracking-widest text-[var(--text-muted)] mb-2">YES</div>
                <div className="text-5xl orbitron font-black text-[var(--green)]">{(getPrice(selectedMarket) * 100).toFixed(1)}%</div>
                <div className="mt-2 h-16">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={priceHistory[selectedMarket.id]?.map((p,i) => ({ v: p })) || []}>
                      <defs><linearGradient id="yesGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.3}/><stop offset="100%" stopColor="#10B981" stopOpacity={0}/></linearGradient></defs>
                      <Area type="monotone" dataKey="v" stroke="#10B981" fill="url(#yesGrad)" strokeWidth={2} dot={false} isAnimationActive={true} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="bg-[var(--bg-surface)] rounded-xl p-5 text-center border border-[var(--border-subtle)]">
                <div className="text-[10px] orbitron tracking-widest text-[var(--text-muted)] mb-2">NO</div>
                <div className="text-5xl orbitron font-black text-[var(--red)]">{((1 - getPrice(selectedMarket)) * 100).toFixed(1)}%</div>
                <div className="mt-2 h-16">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={priceHistory[selectedMarket.id]?.map((p,i) => ({ v: 1 - p })) || []}>
                      <defs><linearGradient id="noGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#EF4444" stopOpacity={0.3}/><stop offset="100%" stopColor="#EF4444" stopOpacity={0}/></linearGradient></defs>
                      <Area type="monotone" dataKey="v" stroke="#EF4444" fill="url(#noGrad)" strokeWidth={2} dot={false} isAnimationActive={true} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Trading */}
            {authToken && (
              <div className="mt-4 pt-4 border-t border-[var(--border-subtle)]">
                <TradingPanel
                  marketId={selectedMarket.id}
                  tokenId={selectedMarket.clobTokenIds?.[0] || selectedMarket.conditionId}
                  yesPrice={getPrice(selectedMarket) * 100}
                  token={authToken}
                  mode={authMode}
                  marketQuestion={selectedMarket.question}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Background particles */}
      <Particles />
    </div>
  );
}

function MarketCard({ market, rank, price, liveSnap, history, bankroll, riskPercent, onClick }: {
  market: Market; rank: number; price: number; liveSnap?: PriceSnapshot;
  history: number[]; bankroll: number; riskPercent: number; onClick: () => void;
}) {
  const prob = price * 100;
  const posSize = (bankroll * riskPercent / 100) / (prob / 100);
  const volume = market.volumeNum || market.volume || 0;
  const change = market.oneDayPriceChange || 0;
  const flashClass = liveSnap?.direction === 'up' ? 'price-up' : liveSnap?.direction === 'down' ? 'price-down' : '';

  const chartData = history.length > 0
    ? history.map((p, i) => ({ v: p * 100 }))
    : [{ v: prob }, { v: prob }];

  const isHot = volume > 500000;
  const isNew = rank <= 3;

  return (
    <div
      onClick={onClick}
      className={`glass-panel p-4 cursor-pointer transition-all duration-300 hover:scale-[1.01] hover:border-[var(--gold)]/30 group ${flashClass} ${isHot ? 'glow-border' : ''}`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-1.5">
          {isHot && <span className="text-[9px] orbitron tracking-wider px-1.5 py-0.5 rounded bg-[var(--red)]/10 text-[var(--red)]">HOT</span>}
          {isNew && <span className="text-[9px] orbitron tracking-wider px-1.5 py-0.5 rounded bg-[var(--gold)]/10 text-[var(--gold)]">TOP</span>}
          <span className="text-[9px] text-[var(--text-muted)] tracking-wider uppercase">{market.tags?.[0] || 'MARKET'}</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
          <span>{formatNum(volume)} vol</span>
        </div>
      </div>

      <div className="text-sm exo font-medium leading-snug mb-3 line-clamp-2 group-hover:text-[var(--gold)] transition-colors duration-200">
        {market.question}
      </div>

      <div className="flex items-end justify-between">
        <div className="flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl orbitron font-bold text-[var(--green)]">
              {prob.toFixed(1)}%
            </span>
            <span className={`text-xs orbitron ${change >= 0 ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>
              {change >= 0 ? '+' : ''}{change.toFixed(1)}%
            </span>
          </div>
          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
            Bet {posSize.toFixed(0)} sh · ROI {(100 / prob * 100 - 100).toFixed(0)}%
          </div>
        </div>

        <div className="w-24 h-10">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id={`grad-${market.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={prob >= 50 ? '#10B981' : '#EF4444'} stopOpacity={0.25}/>
                  <stop offset="100%" stopColor={prob >= 50 ? '#10B981' : '#EF4444'} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke={prob >= 50 ? '#10B981' : '#EF4444'} fill={`url(#grad-${market.id})`} strokeWidth={1.5} dot={false} isAnimationActive={true} animationDuration={800} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function formatNum(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n >= 1 ? n.toFixed(0) : n.toFixed(2);
}
function formatVol(v: number): string {
  if (!v) return '$0';
  if (v >= 1e6) return `$${(v/1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v/1e3).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

function Particles() {
  if (typeof window === 'undefined') return null;
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 25 }).map((_, i) => (
        <span key={i} className="data-particle" style={{
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 4}s`,
          animationDuration: `${2 + Math.random() * 4}s`,
          fontSize: `${8 + Math.random() * 6}px`,
        }}>
          {['$','₿','⟠','◈','⬡','◉','✦','·','USDC','ETH','MATIC'][i % 11]}
        </span>
      ))}
    </div>
  );
}
