import { useState, useEffect, useRef } from 'react';
import { 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { 
  RefreshCw,
  Zap,
  Clock,
  Activity,
  Wallet,
  Radio,
  TrendingUp,
  TrendingDown,
  Eye,
  DollarSign,
  Plug,
  LogIn
} from 'lucide-react';

interface Market {
  id: string;
  question: string;
  volume: number;
  volumeNum?: number;
  openInterest: number;
  outcomePrices: string[];
  tags: string[];
  endsAt: string;
  active: boolean;
  closed: boolean;
  oneDayPriceChange?: number;
  liquidity?: number;
  liquidityNum?: number;
}

interface OrderBook {
  bids: { price: number; size: number }[];
  asks: { price: number; size: number }[];
}

interface WalletState {
  connected: boolean;
  address: string | null;
  balance: string | null;
}

export function Dashboard() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
  const [orderBook, setOrderBook] = useState<OrderBook | null>(null);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [priceDirection, setPriceDirection] = useState<'up' | 'down' | null>(null);
  const [totalVolume, setTotalVolume] = useState(0);
  const [priceHistory, setPriceHistory] = useState<{[key: string]: number[]}>({});
  const [tick, setTick] = useState(0);
  
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    address: null,
    balance: null
  });
  
  const wsRef = useRef<WebSocket | null>(null);
  const lastPriceRef = useRef<number | null>(null);
  
  const [bankroll, setBankroll] = useState(1000);
  const [riskPercent, setRiskPercent] = useState(2);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchMarkets();
    const interval = setInterval(fetchMarkets, 2000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    connectWebSocket();
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  // Check for existing wallet connection on mount
  useEffect(() => {
    checkWalletConnection();
  }, []);

  const connectWallet = async () => {
    try {
      if (!(window as any).ethereum) {
        alert('Please install MetaMask wallet!');
        return;
      }
      
      const accounts = await (window as any).ethereum.request({ 
        method: 'eth_requestAccounts' 
      });
      
      if (accounts.length > 0) {
        const address = accounts[0];
        const balance = await (window as any).ethereum.request({
          method: 'eth_getBalance',
          params: [address, 'latest']
        });
        
        const ethBalance = parseInt(balance, 16) / 1e18;
        
        setWallet({
          connected: true,
          address: address,
          balance: ethBalance.toFixed(4)
        });
      }
    } catch (error) {
      console.error('Wallet connection error:', error);
    }
  };

  const checkWalletConnection = async () => {
    try {
      if ((window as any).ethereum) {
        const accounts = await (window as any).ethereum.request({ 
          method: 'eth_accounts' 
        });
        
        if (accounts.length > 0) {
          const address = accounts[0];
          const balance = await (window as any).ethereum.request({
            method: 'eth_getBalance',
            params: [address, 'latest']
          });
          
          const ethBalance = parseInt(balance, 16) / 1e18;
          
          setWallet({
            connected: true,
            address: address,
            balance: ethBalance.toFixed(4)
          });
        }
      }
    } catch (error) {
      console.error('Wallet check error:', error);
    }
  };

  const disconnectWallet = () => {
    setWallet({
      connected: false,
      address: null,
      balance: null
    });
  };

  const formatAddress = (addr: string) => {
    if (!addr) return '';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const connectWebSocket = () => {
    try {
      const ws = new WebSocket('wss://ws-live-data.polymarket.com');
      
      ws.onopen = () => {
        setWsConnected(true);
      };
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const newPrice = data.price ?? data.trade?.price;
          if (newPrice !== undefined) {
            if (lastPriceRef.current !== null && newPrice !== lastPriceRef.current) {
              setPriceDirection(newPrice > lastPriceRef.current ? 'up' : 'down');
              setTimeout(() => setPriceDirection(null), 300);
            }
            lastPriceRef.current = newPrice;
            setLivePrice(newPrice);
            setLastUpdate(new Date());
          }
        } catch {}
      };
      
      ws.onclose = () => {
        setWsConnected(false);
        setTimeout(connectWebSocket, 2000);
      };
      
      ws.onerror = () => {
        setWsConnected(false);
      };
      
      wsRef.current = ws;
    } catch {}
  };

  const fetchMarkets = async () => {
    try {
      const response = await fetch('http://localhost:3001/markets?limit=50');
      if (!response.ok) throw new Error('API error');
      const data = await response.json();
      setMarkets(Array.isArray(data) ? data : []);
      
      const total = data.reduce((acc: number, m: Market) => acc + (m.volumeNum || m.volume || 0), 0);
      setTotalVolume(total);
      
      data.forEach((m: Market) => {
        const prob = formatProb(m.outcomePrices);
        setPriceHistory(prev => {
          const history = prev[m.id] || [];
          const newHistory = [...history, prob].slice(-20);
          return { ...prev, [m.id]: newHistory };
        });
      });
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const fetchOrderBook = async (marketId: string) => {
    try {
      const response = await fetch(`http://localhost:3001/markets/${marketId}/orderbook`);
      if (response.ok) {
        const data = await response.json();
        setOrderBook(data);
      }
    } catch {}
  };

  const formatVol = (vol: number) => {
    if (!vol) return '$0';
    if (vol >= 1000000) return `$${(vol / 1000000).toFixed(1)}M`;
    if (vol >= 1000) return `$${(vol / 1000).toFixed(1)}K`;
    return `$${vol}`;
  };

  const formatProb = (prob: string | string[] | undefined) => {
    if (!prob) return 50;
    let val = Array.isArray(prob) ? prob[0] : prob;
    if (typeof val === 'string') {
      try { val = JSON.parse(val)[0]; } catch {}
    }
    const num = parseFloat(val) * 100;
    return isNaN(num) ? 50 : num;
  };

  const sortedMarkets = [...markets]
    .filter(m => m && m.question && m.active !== false && m.closed !== true)
    .sort((a, b) => (b.volumeNum || b.volume || 0) - (a.volumeNum || a.volume || 0))
    .slice(0, 20);

  const MarketCard = ({ market, rank }: { market: Market; rank: number }) => {
    const prob = formatProb(market.outcomePrices);
    const isGreen = prob >= 50;
    const volume = market.volumeNum || market.volume || 0;
    const liquidity = market.liquidityNum || market.liquidity || 0;
    const positionSize = (bankroll * riskPercent / 100) / (prob / 100);
    const history = priceHistory[market.id] || [];
    
    const chartData = history.length > 0 
      ? history.map((p, i) => ({ value: p }))
      : Array(10).fill(0).map((_, i) => ({ value: 50 + (Math.random() - 0.5) * 10 }));

    return (
      <div 
        onClick={() => { setSelectedMarket(market); fetchOrderBook(market.id); }}
        className={`bg-terminal-surface border rounded-lg p-3 cursor-pointer transition-all hover:scale-[1.02] ${
          rank <= 3 ? 'border-accent-blue' : 'border-terminal-border'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className={`text-xs px-1.5 py-0.5 rounded ${
            rank <= 3 ? 'bg-accent-blue/20 text-accent-blue font-bold' : 'bg-terminal-bg text-terminal-muted'
          }`}>
            #{rank}
          </span>
          {market.tags?.[0] && (
            <span className="text-xs px-1.5 py-0.5 bg-terminal-bg rounded text-terminal-muted">
              {market.tags[0]}
            </span>
          )}
        </div>
        
        <h3 className="text-xs font-medium line-clamp-2 mb-2 leading-tight">
          {market.question}
        </h3>
        
        <div className="h-10 mb-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id={`grad${market.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isGreen ? '#00ff88' : '#ff4444'} stopOpacity={0.4}/>
                  <stop offset="95%" stopColor={isGreen ? '#00ff88' : '#ff4444'} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke={isGreen ? '#00ff88' : '#ff4444'} 
                fill={`url(#grad${market.id})`}
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        
        <div className="flex items-center justify-between mb-2">
          <div className={`text-xl font-bold ${isGreen ? 'text-accent-green' : 'text-accent-red'}`}>
            {prob.toFixed(0)}%
          </div>
          <div className={`text-xs ${(market.oneDayPriceChange || 0) >= 0 ? 'text-accent-green' : 'text-accent-red'}`}>
            {(market.oneDayPriceChange || 0) >= 0 ? '+' : ''}{(market.oneDayPriceChange || 0).toFixed(1)}%
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-1 text-xs">
          <div className="text-terminal-muted">Vol: {formatVol(volume)}</div>
          <div className="text-terminal-muted text-right">LiQ: {formatVol(liquidity)}</div>
        </div>
        
        <div className="mt-2 pt-2 border-t border-terminal-border flex justify-between items-center">
          <span className="text-xs text-terminal-muted">Bet {riskPercent}%</span>
          <span className="text-sm font-bold text-accent-blue">${positionSize.toFixed(0)}</span>
        </div>
        
        <div className="flex items-center justify-between mt-1 text-xs text-terminal-muted">
          <Clock className="w-3 h-3" />
          <span>{market.endsAt ? new Date(market.endsAt).toLocaleDateString() : 'TBD'}</span>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 animate-spin text-accent-blue mx-auto mb-4" />
          <div className="text-terminal-muted">Loading markets...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 min-h-screen">
      {/* Live Header */}
      <div className="bg-terminal-surface border border-terminal-border rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Zap className="w-6 h-6 text-accent-blue" />
              <h1 className="text-xl font-bold">CONFIAENMIBRO TRADING</h1>
            </div>
            
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${
              wsConnected ? 'bg-accent-green/20' : 'bg-terminal-bg'
            }`}>
              <Radio className={`w-4 h-4 ${wsConnected ? 'text-accent-green animate-pulse' : 'text-terminal-muted'}`} />
              <span className={`text-sm ${wsConnected ? 'text-accent-green' : 'text-terminal-muted'}`}>
                {wsConnected ? 'CONNECTED' : 'CONNECTING...'}
              </span>
            </div>
            
            {lastUpdate && (
              <div className="flex items-center gap-1 text-xs text-terminal-muted">
                <Clock className="w-3 h-3" />
                <span>{lastUpdate.toLocaleTimeString()}</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-xs text-terminal-muted">Total Volume</div>
              <div className="text-lg font-bold text-accent-blue">
                {formatVol(totalVolume)}
              </div>
            </div>
            
            {/* Wallet Connection */}
            {wallet.connected ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1 bg-accent-green/20 rounded-lg">
                  <Wallet className="w-4 h-4 text-accent-green" />
                  <div className="text-sm">
                    <div className="text-accent-green font-medium">{formatAddress(wallet.address!)}</div>
                    <div className="text-xs text-terminal-muted">{wallet.balance} ETH</div>
                  </div>
                </div>
                <button 
                  onClick={disconnectWallet}
                  className="terminal-btn text-xs"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button 
                onClick={connectWallet}
                className="terminal-btn flex items-center gap-2 bg-accent-blue/20 hover:bg-accent-blue/30"
              >
                <Plug className="w-4 h-4" />
                Connect Wallet
              </button>
            )}
            
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-terminal-muted" />
              <input
                type="number"
                value={bankroll}
                onChange={e => setBankroll(Number(e.target.value))}
                className="terminal-input w-20 text-sm text-right"
              />
              <span className="text-xs text-terminal-muted">@</span>
              <input
                type="number"
                value={riskPercent}
                onChange={e => setRiskPercent(Number(e.target.value))}
                className="terminal-input w-12 text-sm text-center"
              />
              <span className="text-xs text-terminal-muted">%</span>
            </div>
            
            <button onClick={fetchMarkets} className="terminal-btn p-2">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Live Ticker */}
      <div className="bg-terminal-bg border border-terminal-border rounded-lg p-2 mb-4 overflow-hidden">
        <div className="flex items-center gap-4">
          {sortedMarkets.slice(0, 8).map(m => (
            <div key={m.id} className="flex items-center gap-2 text-sm whitespace-nowrap">
              <span className="text-terminal-muted">{m.question.slice(0, 20)}...</span>
              <span className={formatProb(m.outcomePrices) >= 50 ? 'text-accent-green' : 'text-accent-red'}>
                {formatProb(m.outcomePrices).toFixed(0)}%
              </span>
              <Activity className={`w-3 h-3 ${tick % 2 === 0 ? 'text-accent-green' : 'text-accent-green/50'}`} />
            </div>
          ))}
        </div>
      </div>

      {/* Markets Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {sortedMarkets.map((market, idx) => (
          <MarketCard key={market.id} market={market} rank={idx + 1} />
        ))}
      </div>

      {/* Detail Modal */}
      {selectedMarket && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4" onClick={() => setSelectedMarket(null)}>
          <div 
            className="bg-terminal-surface border border-terminal-border rounded-lg w-full max-w-2xl p-6 max-h-[90vh] overflow-auto" 
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-lg font-semibold">{selectedMarket.question}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`flex items-center gap-1 text-xs ${wsConnected ? 'text-accent-green' : 'text-terminal-muted'}`}>
                    <Radio className="w-3 h-3" />
                    {wsConnected ? 'LIVE' : 'OFFLINE'}
                  </span>
                  <Eye className="w-3 h-3 text-terminal-muted" />
                  <span className="text-xs text-terminal-muted">
                    {selectedMarket.volumeNum || selectedMarket.volume} trades
                  </span>
                </div>
              </div>
              <button onClick={() => setSelectedMarket(null)} className="text-2xl">×</button>
            </div>

            {/* Live Price Display */}
            <div className={`grid grid-cols-2 gap-4 mb-4 ${
              priceDirection === 'up' ? 'ring-2 ring-accent-green rounded-lg' : 
              priceDirection === 'down' ? 'ring-2 ring-accent-red rounded-lg' : ''
            }`}>
              <div className="bg-terminal-bg rounded p-4 text-center">
                <div className="text-xs text-terminal-muted mb-2">YES</div>
                <div className={`text-4xl font-bold ${
                  priceDirection === 'up' ? 'text-accent-green animate-pulse' : 
                  priceDirection === 'down' ? 'text-accent-red' : 'text-accent-green'
                }`}>
                  {livePrice ? (livePrice * 100).toFixed(1) : formatProb(selectedMarket.outcomePrices).toFixed(1)}%
                </div>
                {priceDirection === 'up' && <TrendingUp className="w-6 h-6 text-accent-green mx-auto mt-2" />}
              </div>
              <div className="bg-terminal-bg rounded p-4 text-center">
                <div className="text-xs text-terminal-muted mb-2">NO</div>
                <div className="text-4xl font-bold text-accent-red">
                  {livePrice ? ((1 - livePrice) * 100).toFixed(1) : (100 - formatProb(selectedMarket.outcomePrices)).toFixed(1)}%
                </div>
                {priceDirection === 'down' && <TrendingDown className="w-6 h-6 text-accent-red mx-auto mt-2" />}
              </div>
            </div>

            {/* Order Book */}
            {orderBook && (
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-terminal-bg rounded p-3">
                  <div className="text-xs text-terminal-muted mb-2">BIDS (YES)</div>
                  {orderBook.bids?.slice(0, 8).map((bid, i) => (
                    <div key={i} className="flex justify-between text-sm py-0.5">
                      <span className="text-accent-green">{(bid.price * 100).toFixed(0)}%</span>
                      <span className="text-terminal-muted">{bid.size}</span>
                    </div>
                  ))}
                </div>
                <div className="bg-terminal-bg rounded p-3">
                  <div className="text-xs text-terminal-muted mb-2">ASKS (NO)</div>
                  {orderBook.asks?.slice(0, 8).map((ask, i) => (
                    <div key={i} className="flex justify-between text-sm py-0.5">
                      <span className="text-accent-red">{(ask.price * 100).toFixed(0)}%</span>
                      <span className="text-terminal-muted">{ask.size}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Calculator */}
            <div className="bg-terminal-bg rounded p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <DollarSign className="w-4 h-4 text-accent-blue" />
                <div className="text-sm font-medium">POSITION CALCULATOR</div>
              </div>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-xs text-terminal-muted">Your Bankroll</div>
                  <div className="text-xl font-bold">${bankroll}</div>
                </div>
                <div>
                  <div className="text-xs text-terminal-muted">Risk Amount</div>
                  <div className="text-xl font-bold text-accent-blue">${(bankroll * riskPercent / 100).toFixed(0)}</div>
                </div>
                <div>
                  <div className="text-xs text-terminal-muted">Max Shares</div>
                  <div className="text-xl font-bold text-accent-green">
                    {((bankroll * riskPercent / 100) / (formatProb(selectedMarket.outcomePrices) / 100)).toFixed(0)}
                  </div>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-terminal-border text-center">
                <div className="text-xs text-terminal-muted">If YES wins at 100%</div>
                <div className="text-2xl font-bold text-accent-green">
                  +${((bankroll * riskPercent / 100) / (formatProb(selectedMarket.outcomePrices) / 100)).toFixed(0)}
                </div>
                <div className="text-xs text-terminal-muted">
                  ROI: {((100 / formatProb(selectedMarket.outcomePrices)) * 100 - 100).toFixed(0)}%
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-terminal-bg rounded p-3">
                <div className="text-xs text-terminal-muted">Volume</div>
                <div className="font-bold">{formatVol(selectedMarket.volume)}</div>
              </div>
              <div className="bg-terminal-bg rounded p-3">
                <div className="text-xs text-terminal-muted">Liquidity</div>
                <div className="font-bold">{formatVol(selectedMarket.liquidity)}</div>
              </div>
              <div className="bg-terminal-bg rounded p-3">
                <div className="text-xs text-terminal-muted">24h Change</div>
                <div className={`font-bold ${(selectedMarket.oneDayPriceChange || 0) >= 0 ? 'text-accent-green' : 'text-accent-red'}`}>
                  {(selectedMarket.oneDayPriceChange || 0) >= 0 ? '+' : ''}{(selectedMarket.oneDayPriceChange || 0).toFixed(1)}%
                </div>
              </div>
              <div className="bg-terminal-bg rounded p-3">
                <div className="text-xs text-terminal-muted">End Date</div>
                <div className="font-bold">{selectedMarket.endsAt ? new Date(selectedMarket.endsAt).toLocaleDateString() : 'TBD'}</div>
              </div>
            </div>

            {/* Place Bet Button (if wallet connected) */}
            {wallet.connected && (
              <div className="mt-4 pt-4 border-t border-terminal-border">
                <button className="w-full terminal-btn py-3 text-lg font-bold bg-accent-green/20 hover:bg-accent-green/30 text-accent-green">
                  Place Bet (Coming Soon)
                </button>
                <div className="text-xs text-terminal-muted text-center mt-2">
                  Wallet integration ready for betting
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}