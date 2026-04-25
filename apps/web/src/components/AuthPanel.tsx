import { useState, useEffect } from 'react';

interface Props {
  onLogin: (token: string, address: string, mode: 'paper' | 'live') => void;
  onLogout: () => void;
  token: string;
  address: string;
  mode: 'paper' | 'live';
}

export function AuthPanel({ onLogin, onLogout, token, address, mode }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [apiPassphrase, setApiPassphrase] = useState('');
  const [keyStatus, setKeyStatus] = useState('');
  const [simBalance, setSimBalance] = useState(200);

  const API = 'http://localhost:3001';

  const headers = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  });

  useEffect(() => {
    if (token && mode === 'paper') fetchBalance();
  }, [token, mode]);

  const fetchBalance = async () => {
    try {
      const res = await fetch(`${API}/simulation/balance`, { headers: headers() });
      if (res.ok) {
        const { balance } = await res.json();
        setSimBalance(balance);
      }
    } catch {}
  };

  const paperLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/auth/paper-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        const { token: jwt } = await res.json();
        localStorage.setItem('cib_token', jwt);
        localStorage.setItem('cib_mode', 'paper');
        onLogin(jwt, '0xDEMO...0000', 'paper');
      } else {
        setError('Paper login failed');
      }
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const walletLogin = async () => {
    setLoading(true);
    setError('');
    try {
      if (!(window as any).ethereum) {
        setError('MetaMask not installed');
        setLoading(false);
        return;
      }

      const accounts = await (window as any).ethereum.request({ method: 'eth_requestAccounts' });
      const address = accounts[0];
      const message = `Sign in to ConfiaEnMiBro\nWallet: ${address}\nTimestamp: ${Date.now()}`;
      const signature = await (window as any).ethereum.request({
        method: 'personal_sign',
        params: [message, address],
      });

      const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, message, signature }),
      });

      if (res.ok) {
        const { token: jwt } = await res.json();
        localStorage.setItem('cib_token', jwt);
        localStorage.setItem('cib_mode', 'live');
        onLogin(jwt, address, 'live');
      } else {
        setError('Login failed');
      }
    } catch (err: any) {
      setError(err.message || 'Login error');
    }
    setLoading(false);
  };

  const logout = () => {
    localStorage.removeItem('cib_token');
    localStorage.removeItem('cib_mode');
    onLogout();
  };

  const saveApiKey = async () => {
    setKeyStatus('');
    try {
      const res = await fetch(`${API}/keys`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          exchange: 'polymarket',
          key: apiKey,
          secret: apiSecret,
          passphrase: apiPassphrase || undefined,
        }),
      });
      if (res.ok) {
        setKeyStatus('API keys saved');
        setApiKey('');
        setApiSecret('');
        setApiPassphrase('');
      } else {
        setKeyStatus('Failed to save API keys');
      }
    } catch {
      setKeyStatus('Error saving API keys');
    }
  };

  if (token) {
    return (
      <div className="bg-terminal-surface border border-terminal-border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${mode === 'live' ? 'bg-accent-green' : 'bg-accent-blue'}`} />
            <span className="text-sm text-white font-mono">
              {mode === 'paper' ? 'PAPER TRADER' : `${address.slice(0, 6)}...${address.slice(-4)}`}
            </span>
          </div>
          <button
            onClick={logout}
            className="text-xs text-terminal-muted hover:text-accent-red transition-colors"
          >
            DISCONNECT
          </button>
        </div>

        {mode === 'paper' && (
          <div className="bg-terminal-bg rounded p-2 text-center">
            <div className="text-xs text-terminal-muted">Simulated Balance</div>
            <div className="text-lg font-bold text-accent-blue">${simBalance.toFixed(2)} USDC</div>
          </div>
        )}

        {mode === 'live' && (
          <div className="border-t border-terminal-border pt-3">
            <p className="text-xs text-terminal-muted mb-2">CLOB API Keys</p>
            <input
              type="text"
              placeholder="API Key"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              className="w-full bg-terminal-bg border border-terminal-border rounded p-1.5 text-white text-xs mb-1.5"
            />
            <input
              type="password"
              placeholder="API Secret"
              value={apiSecret}
              onChange={e => setApiSecret(e.target.value)}
              className="w-full bg-terminal-bg border border-terminal-border rounded p-1.5 text-white text-xs mb-1.5"
            />
            <input
              type="text"
              placeholder="Passphrase (optional)"
              value={apiPassphrase}
              onChange={e => setApiPassphrase(e.target.value)}
              className="w-full bg-terminal-bg border border-terminal-border rounded p-1.5 text-white text-xs mb-2"
            />
            <button
              onClick={saveApiKey}
              className="w-full py-1.5 bg-accent-blue text-terminal-bg text-xs font-bold rounded hover:bg-blue-600 transition-colors"
            >
              SAVE API KEYS
            </button>
            {keyStatus && <p className="text-xs mt-1 text-terminal-muted">{keyStatus}</p>}
          </div>
        )}
      </div>
    );
  }

  const savedMode = localStorage.getItem('cib_mode') as 'paper' | 'live' | null;
  const currentMode = mode || savedMode || 'paper';

  return (
    <div className="bg-terminal-surface border border-terminal-border rounded-lg p-4 space-y-3">
      <div className="flex gap-2">
        <button
          onClick={() => { localStorage.setItem('cib_mode', 'paper'); }}
          className={`flex-1 py-2 rounded text-xs font-bold transition-colors ${currentMode === 'paper' ? 'bg-accent-blue text-terminal-bg' : 'bg-terminal-bg text-terminal-muted border border-terminal-border'}`}
        >
          PAPER
        </button>
        <button
          onClick={() => { localStorage.setItem('cib_mode', 'live'); }}
          className={`flex-1 py-2 rounded text-xs font-bold transition-colors ${currentMode === 'live' ? 'bg-accent-blue text-terminal-bg' : 'bg-terminal-bg text-terminal-muted border border-terminal-border'}`}
        >
          LIVE
        </button>
      </div>

      {currentMode === 'paper' ? (
        <button
          onClick={paperLogin}
          disabled={loading}
          className="w-full py-2 bg-accent-blue text-terminal-bg font-bold rounded hover:bg-blue-600 disabled:opacity-50 transition-colors text-sm"
        >
          {loading ? 'STARTING...' : 'START PAPER TRADING ($200 USDC)'}
        </button>
      ) : (
        <button
          onClick={walletLogin}
          disabled={loading}
          className="w-full py-2 bg-accent-green text-terminal-bg font-bold rounded hover:bg-green-600 disabled:opacity-50 transition-colors text-sm"
        >
          {loading ? 'CONNECTING...' : 'CONNECT WALLET'}
        </button>
      )}

      {error && <p className="text-xs text-accent-red">{error}</p>}
    </div>
  );
}
