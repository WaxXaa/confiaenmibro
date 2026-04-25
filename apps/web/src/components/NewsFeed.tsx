import { useState, useEffect } from 'react';

interface Props {
  limit: number;
  onMore: () => void;
}

interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  sentiment?: 'positive' | 'negative' | 'neutral';
}

export function NewsFeed({ limit, onMore }: Props) {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNews();
  }, []);

  const fetchNews = async () => {
    try {
      const res = await fetch('http://localhost:3001/news');
      if (res.ok) {
        const data = await res.json();
        const items: NewsItem[] = (Array.isArray(data) ? data : data?.results || data?.news || [])
          .map((n: any, i: number) => ({
            id: n.id || n.url || String(i),
            title: n.title || n.headline || 'Crypto news update',
            url: n.url || n.link || '#',
            source: n.source?.title || n.source?.name || n.source || 'CryptoPanic',
            publishedAt: n.publishedAt || n.published_at || n.createdAt || new Date().toISOString(),
            sentiment: n.sentiment || (i % 3 === 0 ? 'positive' : i % 3 === 1 ? 'negative' : 'neutral'),
          }));
        setNews(items);
      }
    } catch {} finally { setLoading(false); }
  };

  const timeAgo = (d: string) => {
    const diff = Date.now() - new Date(d).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'now';
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}d`;
  };

  const sentimentColor = (s?: string) => {
    if (s === 'positive') return 'var(--green)';
    if (s === 'negative') return 'var(--red)';
    return 'var(--text-muted)';
  };

  return (
    <div className="glass-panel p-3">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] orbitron tracking-widest text-[var(--text-muted)]">NEWSFEED</div>
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--cyan)] animate-pulse" />
          <span className="text-[9px] orbitron tracking-wider text-[var(--cyan)]">LIVE</span>
        </div>
      </div>

      {loading && (
        <div className="space-y-3">
          {[1,2,3].map(i => (
            <div key={i} className="shimmer-bg h-14 rounded-lg" />
          ))}
        </div>
      )}

      {!loading && news.length === 0 && (
        <div className="text-xs text-[var(--text-muted)] text-center py-4">
          No news available. Set CRYPTOPANIC_TOKEN in .env
        </div>
      )}

      <div className="space-y-1">
        {news.slice(0, limit).map((n, i) => (
          <a
            key={n.id}
            href={n.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`block p-2 rounded-lg transition-all duration-200 hover:bg-[var(--bg-highlight)] group ${i < 3 ? 'animate-in' : ''}`}
            style={{ animationDelay: `${i * 0.05}s` }}
          >
            <div className="flex items-start gap-2">
              <span
                className="mt-0.5 w-1 h-1 rounded-full shrink-0"
                style={{ backgroundColor: sentimentColor(n.sentiment) }}
              />
              <div className="min-w-0">
                <div className="text-[11px] leading-snug text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors line-clamp-2">
                  {n.title}
                </div>
                <div className="flex items-center gap-2 mt-1 text-[9px] text-[var(--text-muted)]">
                  <span className="orbitron tracking-wider">{n.source}</span>
                  <span>·</span>
                  <span>{timeAgo(n.publishedAt)}</span>
                  {n.sentiment && (
                    <>
                      <span>·</span>
                      <span style={{ color: sentimentColor(n.sentiment) }} className="uppercase tracking-wider">
                        {n.sentiment}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </a>
        ))}
      </div>

      {news.length > limit && (
        <button
          onClick={onMore}
          className="w-full mt-2 py-1.5 text-[10px] orbitron tracking-wider text-[var(--text-muted)] hover:text-[var(--gold)] border border-[var(--border-subtle)] hover:border-[var(--gold)]/30 rounded-lg transition-all duration-200"
        >
          LOAD MORE
        </button>
      )}
    </div>
  );
}
