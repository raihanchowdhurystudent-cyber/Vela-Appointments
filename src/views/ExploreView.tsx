import React, { useMemo, useState } from 'react';
import { MapPin, Search, SlidersHorizontal, Star } from 'lucide-react';
import type { ConsultationMode, PageId, Specialist } from '../types/appointment';
import { formatBdt } from '../utils/currency';

interface ExploreViewProps {
  specialists: Specialist[];
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onNavigate: (page: PageId, param?: string, label?: string) => void;
  onQuickBook: (specialistId: string) => void;
}

const CATEGORIES = ['All', 'Healthcare', 'Legal & Wealth', 'Architecture', 'Wellness'] as const;
const MODES: ('All' | ConsultationMode)[] = [
  'All',
  'In-Person Studio',
  'Encrypted Video',
  'Priority Phone',
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  specialists,
  searchQuery,
  onSearchQueryChange,
  onNavigate,
  onQuickBook,
}) => {
  const [category, setCategory] = useState<string>('All');
  const [mode, setMode] = useState<'All' | ConsultationMode>('All');
  const [sortBy, setSortBy] = useState<'rating' | 'price' | 'experience'>('rating');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return specialists
      .filter((sp) => {
        if (category !== 'All' && sp.category !== category) return false;
        if (mode !== 'All' && !sp.modes.includes(mode)) return false;
        if (q) {
          const hay = `${sp.name} ${sp.title} ${sp.category} ${sp.location} ${sp.services.map((s) => s.title).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rating') return b.rating - a.rating;
        if (sortBy === 'experience') return b.experienceYears - a.experienceYears;
        const minA = Math.min(...a.services.map((s) => s.priceBdt));
        const minB = Math.min(...b.services.map((s) => s.priceBdt));
        return minA - minB;
      });
  }, [specialists, category, mode, sortBy, searchQuery]);

  return (
    <div className="space-y-8">
      <div data-aos="fade-up" className="vela-surface rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
              Specialist & Advisory Directory
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              Filter by clinical, legal, architectural, or wellness domain and reserve an instant slot.
            </p>
          </div>
          <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
            Showing {filtered.length} of {specialists.length} practitioners
          </div>
        </div>

        {/* Search & Sort Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div
            className="md:col-span-6 flex items-center gap-2 px-3.5 h-10 rounded-xl border"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--accent-soft)' }}
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Filter by name, specialty, city, or service..."
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'All' | ConsultationMode)}
              aria-label="Filter by consultation mode"
              className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface-solid)',
                color: 'var(--text-primary)',
              }}
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  Mode: {m}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'rating' | 'price' | 'experience')}
              aria-label="Sort specialists"
              className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface-solid)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="rating">Sort: Top Rated</option>
              <option value="price">Sort: Lowest Fee</option>
              <option value="experience">Sort: Most Experienced</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors border whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="vela-surface rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
            No specialists match your current filters
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Clear your search query or broaden the selected consultation mode.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setMode('All');
              onSearchQueryChange('');
            }}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((sp) => (
            <article
              key={sp.id}
              data-aos="fade-up"
              className="vela-surface rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img
                    src={sp.avatarUrl}
                    alt={sp.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-xl object-cover shrink-0 border"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                        {sp.category}
                      </span>
                      <span className="text-xs font-mono-tabular flex items-center gap-1" style={{ color: 'var(--text-primary)' }}>
                        <Star className="w-3.5 h-3.5 fill-current" style={{ color: 'var(--accent)' }} />
                        {sp.rating.toFixed(2)}
                      </span>
                    </div>
                    <h2 className="text-lg font-display font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                      {sp.name}
                    </h2>
                    <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {sp.title}
                    </p>
                  </div>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {sp.bio}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    {sp.location}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{sp.languages.join(', ')}</span>
                </div>
              </div>

              <div className="pt-4 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
                  From <strong style={{ color: 'var(--text-primary)' }}>{formatBdt(Math.min(...sp.services.map((s) => s.priceBdt)))}</strong> · Next: <strong style={{ color: 'var(--text-primary)' }}>{sp.nextAvailableLabel}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('specialist', sp.id, sp.name)}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickBook(sp.id)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
