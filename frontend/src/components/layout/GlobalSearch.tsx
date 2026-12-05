import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import type { UserRole } from '../../types';
import type { GlobalSearchResult } from '../../types/dashboard';
import { dashboardApi } from '../../services/dashboardApi';

export const GlobalSearch: React.FC<{ activeRole: UserRole }> = ({ activeRole }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setLoading(true);
      dashboardApi
        .search(trimmed, activeRole)
        .then((res) => setResults(res.results))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, activeRole]);

  return (
    <div className="relative w-full max-w-sm">
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-forest-700 focus-within:bg-white">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="search"
          aria-label="Global workspace search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={`Search ${activeRole.replace('_', ' ')} workspace...`}
          className="w-full bg-transparent text-xs text-forest-950 placeholder:text-slate-400 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
            }}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 rounded-2xl border border-forest-900/10 bg-white p-2 shadow-xl">
          {loading ? (
            <p className="px-3 py-2 text-xs text-slate-500">Searching authorized records...</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-500">
              No matching results for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {results.map((item) => (
                <button
                  key={`${item.category}-${item.id}`}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery('');
                    navigate(item.route);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-forest-50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-forest-950">{item.title}</p>
                    <p className="truncate text-[11px] text-slate-500">{item.subtitle}</p>
                  </div>
                  <span className="ml-2 shrink-0 rounded-md bg-solar-100 px-2 py-0.5 text-[10px] font-semibold text-forest-900">
                    {item.category}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
