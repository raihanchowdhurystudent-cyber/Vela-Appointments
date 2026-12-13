import React, { useState } from 'react';
import { Award, CalendarDays, CheckSquare, Globe2, MapPin, Square, Star } from 'lucide-react';
import type { PageId, Specialist } from '../types/appointment';
import { formatBdt } from '../utils/currency';

interface SpecialistDetailViewProps {
  specialist: Specialist;
  onNavigate: (page: PageId, param?: string, label?: string) => void;
  onBookService: (specialistId: string, serviceId: string) => void;
}

export const SpecialistDetailView: React.FC<SpecialistDetailViewProps> = ({
  specialist,
  onNavigate,
  onBookService,
}) => {
  const [checkedPrep, setCheckedPrep] = useState<Record<number, boolean>>({});

  const togglePrep = (idx: number) => {
    setCheckedPrep((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="space-y-8">
      {/* Header Profile Card */}
      <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col md:flex-row gap-6 items-start">
          <img
            src={specialist.avatarUrl}
            alt={specialist.name}
            referrerPolicy="no-referrer"
            className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl object-cover shrink-0 border"
            style={{ borderColor: 'var(--border-strong)' }}
          />
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                {specialist.category} · {specialist.suiteName}
              </span>
              <span className="text-xs font-mono-tabular flex items-center gap-1" style={{ color: 'var(--text-primary)' }}>
                <Star className="w-4 h-4 fill-current" style={{ color: 'var(--accent)' }} />
                {specialist.rating.toFixed(2)} ({specialist.reviewCount} verified reviews)
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
              {specialist.name}
            </h1>
            <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              {specialist.title}
            </p>
            <p className="text-sm leading-relaxed max-w-3xl" style={{ color: 'var(--text-secondary)' }}>
              {specialist.bio}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs pt-1" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                {specialist.location}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                {specialist.languages.join(', ')}
              </span>
              <span aria-hidden="true">·</span>
              <span>{specialist.experienceYears} years experience</span>
            </div>

            <div className="pt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onBookService(specialist.id, specialist.services[0].id)}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <CalendarDays className="w-4 h-4" />
                <span>Book Appointment</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('explore', undefined, 'Specialists')}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              >
                Back to Directory
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Consultation Packages & Interactive Prep Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section data-aos="fade-up" className="lg:col-span-7 vela-surface rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
            Consultation Packages
          </h2>
          <div className="space-y-3">
            {specialist.services.map((srv) => (
              <div
                key={srv.id}
                className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {srv.title}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {srv.description}
                  </p>
                  <div className="text-xs font-mono-tabular pt-1" style={{ color: 'var(--text-muted)' }}>
                    {srv.durationMinutes} min · {formatBdt(srv.priceBdt)} BDT · {specialist.modes.join(' / ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBookService(specialist.id, srv.id)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  Select
                </button>
              </div>
            ))}
          </div>
        </section>

        <section data-aos="fade-up" data-aos-delay="100" className="lg:col-span-5 space-y-6">
          <div className="vela-surface rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h2 className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
                Verified Credentials
              </h2>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {specialist.credentials.map((cred) => (
                <li key={cred} className="pb-2 border-b last:border-b-0 last:pb-0" style={{ borderColor: 'var(--border-subtle)' }}>
                  {cred}
                </li>
              ))}
            </ul>
          </div>

          <div className="vela-surface rounded-2xl p-6 space-y-3">
            <h2 className="text-base font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
              Interactive Pre-Visit Checklist
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Tick off items to prepare for your session with {specialist.name}.
            </p>
            <div className="space-y-2">
              {specialist.prepChecklist.map((item, idx) => {
                const done = !!checkedPrep[idx];
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => togglePrep(idx)}
                    className="w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 text-xs cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: done ? 'var(--text-muted)' : 'var(--text-primary)',
                    }}
                  >
                    {done ? (
                      <CheckSquare className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Square className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }} />
                    )}
                    <span className={done ? 'line-through' : ''}>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
