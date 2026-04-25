import { useState, useEffect } from 'react';

interface Position {
  conditionId?: string;
  tokenId: string;
  side: string;
  size: number;
  price?: number;
  marketId?: string;
}

interface OrderData {
  orderID: string;
  tokenID: string;
  price: number;
  size: number;
  side: string;
  status: string;
}

interface Props {
  marketId?: string;
  tokenId?: string;
  yesPrice?: number;
  noPrice?: number;
  token?: string;
  mode?: 'paper' | 'live';
  marketQuestion?: string;
}

export function TradingPanel({ marketId, tokenId, yesPrice, noPrice, token, mode, marketQuestion }: Props) {
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderAmount, setOrderAmount] = useState(10);
  const [orderPrice, setOrderPrice] = useState(0.5);
  const [positions, setPositions] = useState<Position[]>([]);
  const [openOrders, setOpenOrders] = useState<OrderData[]>([]);
  const [status, setStatus] = useState('');
  const [deploying, setDeploying] = useState(false);

  const API = 'http://localhost:3001';

  const getToken = () => localStorage.getItem('cib_token') || '';

  useEffect(() => {
    if (yesPrice) setOrderPrice(yesPrice / 100);
  }, [yesPrice]);

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${getToken()}`,
  });

  const fetchPositions = async () => {
    if (!getToken()) return;
    try {
      if (mode === 'paper') {
        const res = await fetch(`${API}/simulation/positions`, { headers: authHeaders() });
        if (res.ok) setPositions(await res.json());
      } else {
        const res = await fetch(`${API}/trading/positions`, { headers: authHeaders() });
        if (res.ok) setPositions(await res.json());
      }
    } catch {}
  };

  const fetchOrders = async () => {
    if (!getToken() || mode === 'paper') return;
    try {
      const res = await fetch(`${API}/trading/orders`, { headers: authHeaders() });
      if (res.ok) setOpenOrders(await res.json());
    } catch {}
  };

  useEffect(() => { fetchPositions(); fetchOrders(); }, [token, marketId]);

  const placeOrder = async () => {
    if (mode === 'paper' && !marketId) return;
    if (mode === 'live' && !tokenId) return;
    setDeploying(true);
    setStatus('Placing order...');
    try {
      const url = mode === 'paper'
        ? `${API}/simulation/trade`
        : `${API}/trading/orders`;

      const body = mode === 'paper'
        ? {
            marketId,
            marketQuestion: marketQuestion || '',
            assetId: tokenId || marketId,
            side: orderSide,
            price: orderPrice,
            size: orderAmount,
          }
        : {
            tokenID: tokenId,
            price: orderPrice,
            size: orderAmount,
            side: orderSide,
          };

      const res = await fetch(url, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setStatus(`Order placed! ${data.balance ? `Balance: $${data.balance.toFixed(2)}` : ''}`);
        fetchPositions();
      } else {
        setStatus(`Failed: ${data.errorMsg || 'Unknown error'}`);
      }
    } catch (err: any) {
      setStatus(`Error: ${err.message}`);
    }
    setDeploying(false);
  };

  const cancelOrder = async (orderId: string) => {
    await fetch(`${API}/trading/orders/${orderId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    fetchOrders();
  };

  return (
    <div className="space-y-4">
      <div className="bg-terminal-surface border border-terminal-border rounded-lg p-4">
        <h3 className="text-sm font-bold text-terminal-muted mb-3">PLACE ORDER</h3>
        <div className="flex gap-2 mb-3">
          <button
            onClick={() => setOrderSide('BUY')}
            className={`flex-1 py-2 rounded font-bold text-sm transition-colors ${
              orderSide === 'BUY'
                ? 'bg-accent-green text-terminal-bg'
                : 'bg-terminal-bg text-terminal-muted border border-terminal-border'
            }`}
          >
            BUY YES
          </button>
          <button
            onClick={() => setOrderSide('SELL')}
            className={`flex-1 py-2 rounded font-bold text-sm transition-colors ${
              orderSide === 'SELL'
                ? 'bg-accent-red text-terminal-bg'
                : 'bg-terminal-bg text-terminal-muted border border-terminal-border'
            }`}
          >
            SELL YES
          </button>
        </div>

        <div className="space-y-2">
          <div>
            <label className="text-xs text-terminal-muted">Price (USDC)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="0.99"
              value={orderPrice}
              onChange={e => setOrderPrice(parseFloat(e.target.value) || 0)}
              className="w-full bg-terminal-bg border border-terminal-border rounded p-2 text-white text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-xs text-terminal-muted">Amount (shares)</label>
            <input
              type="number"
              min="1"
              value={orderAmount}
              onChange={e => setOrderAmount(parseFloat(e.target.value) || 0)}
              className="w-full bg-terminal-bg border border-terminal-border rounded p-2 text-white text-sm mt-1"
            />
          </div>
        </div>

        <div className="flex gap-2 text-xs text-terminal-muted mt-3">
          <span>Total: ${(orderPrice * orderAmount).toFixed(2)} USDC</span>
          <span className="text-accent-green">Max profit: ${(orderAmount - orderPrice * orderAmount).toFixed(2)}</span>
        </div>

        <button
          onClick={placeOrder}
          disabled={deploying || !tokenId}
          className="w-full mt-3 py-2 bg-accent-blue text-terminal-bg font-bold rounded hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          {deploying ? 'SENDING...' : 'PLACE ORDER'}
        </button>

        {status && (
          <p className="text-xs mt-2 text-terminal-muted">{status}</p>
        )}
      </div>

      {openOrders.length > 0 && (
        <div className="bg-terminal-surface border border-terminal-border rounded-lg p-4">
          <h3 className="text-sm font-bold text-terminal-muted mb-3">OPEN ORDERS ({openOrders.length})</h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {openOrders.map((o: OrderData) => (
              <div key={o.orderID} className="flex items-center justify-between text-xs bg-terminal-bg p-2 rounded">
                <div>
                  <span className={o.side === 'BUY' ? 'text-accent-green' : 'text-accent-red'}>{o.side}</span>
                  <span className="text-terminal-muted ml-2">{o.size} @ ${o.price}</span>
                </div>
                <button
                  onClick={() => cancelOrder(o.orderID)}
                  className="text-accent-red hover:underline"
                >
                  CANCEL
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {positions.length > 0 && (
        <div className="bg-terminal-surface border border-terminal-border rounded-lg p-4">
          <h3 className="text-sm font-bold text-terminal-muted mb-3">POSITIONS ({positions.length})</h3>
          <div className="space-y-2">
            {positions.slice(0, 10).map((p: Position, i: number) => (
              <div key={i} className="flex items-center justify-between text-xs bg-terminal-bg p-2 rounded">
                <span className={p.side === 'BUY' ? 'text-accent-green' : 'text-accent-red'}>{p.side}</span>
                <span className="text-terminal-muted">{p.size} shares</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
