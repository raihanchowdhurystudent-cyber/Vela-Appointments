import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  CalendarDays,
  ChevronDown,
  Droplets,
  LogIn,
  LogOut,
  Menu,
  Palette,
  Search,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  Appointment,
  PageId,
  Specialist,
  SurfaceFinish,
  ThemeId,
} from '../types/appointment';
import { SURFACE_FINISHES, THEME_ORDER, THEMES } from '../utils/themes';

interface FloatingNavbarIslandProps {
  currentPage: PageId;
  canGoBack: boolean;
  previousLabel?: string;
  isHidden: boolean;
  onBack: () => void;
  onNavigate: (page: PageId, param?: string, label?: string) => void;
  theme: ThemeId;
  onCycleTheme: () => void;
  onSelectTheme: (t: ThemeId) => void;
  surfaceFinish: SurfaceFinish;
  onSelectFinish: (f: SurfaceFinish) => void;
  specialists: Specialist[];
  appointments: Appointment[];
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  authUserEmail?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const FloatingNavbarIsland: React.FC<FloatingNavbarIslandProps> = ({
  currentPage,
  canGoBack,
  previousLabel,
  isHidden,
  onBack,
  onNavigate,
  theme,
  onCycleTheme,
  onSelectTheme,
  surfaceFinish,
  onSelectFinish,
  specialists,
  appointments,
  searchQuery,
  onSearchQueryChange,
  authUserEmail,
  onSignIn,
  onSignOut,
}) => {
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { specialists: [], appointments: [] };
    return {
      specialists: specialists
        .filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.title.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q) ||
            s.location.toLowerCase().includes(q),
        )
        .slice(0, 4),
      appointments: appointments
        .filter(
          (a) =>
            a.referenceCode.toLowerCase().includes(q) ||
            a.specialistName.toLowerCase().includes(q) ||
            a.serviceTitle.toLowerCase().includes(q),
        )
        .slice(0, 3),
    };
  }, [searchQuery, specialists, appointments]);

  const currentThemeMeta = THEMES[theme];
  const nextThemeMeta = THEMES[currentThemeMeta.nextInCycle];

  const navItems: { id: PageId; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'explore', label: 'Specialists' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'appointments', label: 'Bookings' },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <header
      className={`fixed top-3 left-1/2 -translate-x-1/2 z-40 w-[min(1200px,calc(100vw-20px))] transition-all duration-300 ease-out will-change-transform ${
        isHidden
          ? '-translate-y-28 opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100 pointer-events-auto'
      }`}
      style={{ marginTop: 'env(safe-area-inset-top)' }}
    >
      <div className="vela-island rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Back Action + Brand */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBack}
            title={canGoBack ? `Back to ${previousLabel || 'previous page'}` : 'Exit App'}
            aria-label={canGoBack ? `Back to ${previousLabel || 'previous page'}` : 'Back / Exit'}
            className="h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
            style={{ color: 'var(--text-primary)' }}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{canGoBack ? 'Back' : 'Exit'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home', undefined, 'Home')}
            className="text-base sm:text-lg font-display font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
            style={{ color: 'var(--text-primary)' }}
          >
            <span
              className="w-2.5 h-2.5 rounded-sm rotate-45 inline-block shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            />
            <span>Vela</span>
          </button>
        </div>

        {/* Center-Left: Desktop / Tablet Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-5 shrink-0" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id, undefined, item.label)}
                className="relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Center-Right: Search Bar inside Floating Navbar Island */}
        <div ref={searchWrapRef} className="relative flex-1 max-w-xs hidden md:block">
          <div
            className="flex items-center gap-2 px-3 h-9 rounded-xl border transition-colors"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: searchFocused ? 'var(--accent)' : 'var(--border-subtle)',
            }}
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  setSearchFocused(false);
                  onNavigate('explore', undefined, 'Specialists');
                }
              }}
              placeholder="Search doctors, suites, IDs..."
              aria-label="Search appointments and specialists"
              className="w-full bg-transparent text-xs sm:text-sm outline-none placeholder:opacity-70"
              style={{ color: 'var(--text-primary)' }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear search"
                className="p-0.5 rounded hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div
              className="absolute top-11 left-0 right-0 rounded-2xl p-2 z-50 vela-island max-h-80 overflow-y-auto"
              role="listbox"
            >
              {searchResults.specialists.length === 0 && searchResults.appointments.length === 0 ? (
                <div className="px-3 py-4 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                  No matching specialists or booking IDs found.
                </div>
              ) : (
                <>
                  {searchResults.specialists.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        onNavigate('specialist', sp.id, sp.name);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                    >
                      <img
                        src={sp.avatarUrl}
                        alt={sp.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                          {sp.name}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                          {sp.category} · {sp.nextAvailableLabel}
                        </div>
                      </div>
                    </button>
                  ))}
                  {searchResults.appointments.map((apt) => (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        onNavigate('appointments', apt.id, 'My Appointments');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                          {apt.referenceCode} · {apt.specialistName}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                          {apt.date} · {apt.timeSlot}
                        </div>
                      </div>
                      <span className="text-[11px] font-medium shrink-0" style={{ color: 'var(--accent)' }}>
                        View
                      </span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Mobile Search Toggle + Theme Cycle Icon + Theme Drawer + Primary Book CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Mobile Search Icon */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Toggle search"
            className="md:hidden h-9 w-9 rounded-xl flex items-center justify-center transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Direct Single-Click Theme Cycle Icon + Popover */}
          <div ref={themeMenuRef} className="relative flex items-center">
            <button
              type="button"
              onClick={onCycleTheme}
              title={`Theme: ${currentThemeMeta.name} — Click to switch to ${nextThemeMeta.name}`}
              aria-label={`Switch theme from ${currentThemeMeta.name} to ${nextThemeMeta.name}`}
              className="h-9 px-2.5 rounded-l-xl flex items-center gap-1.5 text-xs font-medium border-r transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer whitespace-nowrap"
              style={{
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--accent-soft)',
              }}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border shrink-0"
                style={{
                  backgroundColor: currentThemeMeta.swatchHex,
                  borderColor: 'var(--accent)',
                }}
              />
              <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="hidden xl:inline">{currentThemeMeta.shortName}</span>
            </button>
            <button
              type="button"
              onClick={() => setThemeMenuOpen((v) => !v)}
              aria-label="Open theme & glassmorphism studio"
              className="h-9 px-1.5 rounded-r-xl flex items-center justify-center transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              style={{
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--accent-soft)',
              }}
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {themeMenuOpen && (
              <div className="absolute right-0 top-11 w-72 sm:w-80 rounded-2xl p-4 z-50 vela-island space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Theme & Liquid Studio
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Current: {currentThemeMeta.name}
                    </div>
                  </div>
                  {(theme === 'black' || theme === 'classic-green' || theme === 'light-aqua' || theme === 'light-yellow') && (
                    <button
                      type="button"
                      onClick={() => onSelectTheme('dark-red')}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      <span>Dark Red</span>
                    </button>
                  )}
                </div>

                {/* All 6 Color Palettes */}
                <div className="grid grid-cols-2 gap-1.5">
                  {THEME_ORDER.map((id) => {
                    const meta = THEMES[id];
                    const active = theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectTheme(id)}
                        className="px-2.5 py-2 rounded-xl flex items-center gap-2 text-left text-xs font-medium transition-all cursor-pointer border"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span
                          className="w-4 h-4 rounded-md border shrink-0"
                          style={{
                            backgroundColor: meta.swatchHex,
                            borderColor: meta.accentHex,
                          }}
                        />
                        <span className="truncate">{meta.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Transition Pairs */}
                <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Quick Color Swaps
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectTheme(theme === 'dark-red' ? 'black' : 'dark-red')}
                      className="px-2 py-1 rounded-lg text-[11px] border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                    >
                      Dark Red ↔ Black
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTheme(theme === 'dark-red' ? 'classic-green' : 'dark-red')}
                      className="px-2 py-1 rounded-lg text-[11px] border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                    >
                      Dark Red ↔ Green
                    </button>
                    <button
                      type="button"
                      onClick={() => onCycleTheme()}
                      className="px-2 py-1 rounded-lg text-[11px] border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent)' }}
                    >
                      Next → {nextThemeMeta.shortName}
                    </button>
                  </div>
                </div>

                {/* Liquid / Glassmorphism Surface Finish */}
                <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    <Droplets className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    <span>Glass & Liquid Finish</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['liquid', 'glass', 'solid'] as SurfaceFinish[]).map((f) => {
                      const active = surfaceFinish === f;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => onSelectFinish(f)}
                          className="px-2 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer border transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          }}
                        >
                          {SURFACE_FINISHES[f].label.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cloud Sync Account */}
                <div className="pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  {authUserEmail ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setThemeMenuOpen(false);
                          onNavigate('profile', undefined, 'Profile');
                        }}
                        className="flex items-center gap-1.5 min-w-0 cursor-pointer hover:underline text-left"
                      >
                        <UserCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                          {authUserEmail}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setThemeMenuOpen(false);
                          onSignOut();
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer shrink-0 hover:bg-[var(--bg-surface-hover)]"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                      >
                        <LogOut className="w-3 h-3" />
                        <span>Sign Out</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setThemeMenuOpen(false);
                        onSignIn();
                      }}
                      className="w-full py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                    >
                      <LogIn className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>Sign in with Google · Cloud Sync</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={() => onNavigate('book', specialists[0]?.id, 'Book Appointment')}
            className="h-9 px-3 sm:px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>Book</span>
          </button>

          {/* Mobile / Tablet Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Open navigation menu"
            className="lg:hidden h-9 w-9 rounded-xl flex items-center justify-center transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Mobile Search Strip */}
      {mobileSearchOpen && (
        <div className="mt-2 vela-island rounded-2xl p-2.5 md:hidden">
          <div
            className="flex items-center gap-2 px-3 h-10 rounded-xl border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  setMobileSearchOpen(false);
                  onNavigate('explore', undefined, 'Specialists');
                }
              }}
              placeholder="Search specialists, suites, booking ID..."
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(false);
                if (searchQuery.trim()) onNavigate('explore', undefined, 'Specialists');
              }}
              className="text-xs font-semibold px-2 py-1 rounded-lg cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              Go
            </button>
          </div>
        </div>
      )}

      {/* Responsive Tablet/Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="mt-2 vela-island rounded-2xl p-3 lg:hidden grid grid-cols-2 sm:grid-cols-3 gap-2">
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(item.id, undefined, item.label);
                }}
                className="px-3 py-2.5 rounded-xl text-xs font-medium text-left flex items-center justify-between cursor-pointer border"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                <span>{item.label}</span>
                {item.id === 'profile' && <User className="w-3.5 h-3.5 opacity-75" />}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
