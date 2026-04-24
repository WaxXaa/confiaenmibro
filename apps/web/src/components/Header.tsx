import { useState } from 'react';
import { Search } from 'lucide-react';

export function Header() {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <header className="h-14 bg-terminal-surface border-b border-terminal-border flex items-center px-4 justify-between">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-bold text-accent-blue">
          POLYMARKET<span className="text-accent-green">_</span>
        </h1>
        <nav className="flex gap-1">
          {['Markets', 'Events', 'Watchlist', 'Analytics'].map((item) => (
            <button
              key={item}
              className={`px-3 py-1 text-sm rounded ${
                item === 'Markets' 
                  ? 'bg-terminal-border text-terminal-text' 
                  : 'text-terminal-muted hover:text-terminal-text'
              }`}
            >
              {item}
            </button>
          ))}
        </nav>
      </div>
      
      <div className="flex items-center gap-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-terminal-muted" />
          <input
            type="text"
            placeholder="Search markets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="terminal-input pl-9 w-64 text-sm"
          />
        </div>
        <div className="text-xs text-terminal-muted">
          {new Date().toLocaleTimeString('en-US', { 
            hour12: false,
            hour: '2-digit', 
            minute: '2-digit',
            second: '2-digit'
          })}
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-accent-green animate-pulse"></span>
          <span className="text-xs text-accent-green">LIVE</span>
        </div>
      </div>
    </header>
  );
}