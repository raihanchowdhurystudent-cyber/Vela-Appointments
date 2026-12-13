import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { MessageSquarePlus, ShieldCheck, Star } from 'lucide-react';
import type { Appointment, FeedbackEntry, Specialist } from '../types/appointment';

interface FeedbackSectionProps {
  feedbacks: FeedbackEntry[];
  specialists: Specialist[];
  appointments: Appointment[];
  authUser: User | null;
  onSignIn: () => void;
  onSubmitFeedback: (payload: {
    authorName: string;
    specialistName: string;
    bookingRef: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
}

export const FeedbackSection: React.FC<FeedbackSectionProps> = ({
  feedbacks,
  specialists,
  appointments,
  authUser,
  onSignIn,
  onSubmitFeedback,
}) => {
  const [rating, setRating] = useState(5);
  const [specialistName, setSpecialistName] = useState(specialists[0]?.name || '');
  const [bookingRef, setBookingRef] = useState('');
  const [authorName, setAuthorName] = useState(authUser?.displayName || '');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const avgRating = useMemo(() => {
    if (feedbacks.length === 0) return 0;
    const sum = feedbacks.reduce((acc, f) => acc + f.rating, 0);
    return sum / feedbacks.length;
  }, [feedbacks]);

  const userBookingRefs = useMemo(
    () => appointments.filter((a) => a.referenceCode).map((a) => a.referenceCode),
    [appointments],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!authUser) {
      onSignIn();
      return;
    }
    if (comment.trim().length < 5) {
      setErrorMsg('Please write at least 5 characters in your transparent feedback.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitFeedback({
        authorName: (authorName || authUser.displayName || 'Client').trim(),
        specialistName: specialistName || specialists[0]?.name || 'Vela Studio',
        bookingRef: bookingRef.trim(),
        rating,
        comment: comment.trim(),
      });
      setComment('');
      setSuccessMsg('Your feedback is now publicly visible in the transparent ledger.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to post feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section data-aos="fade-up" className="vela-surface rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
            Transparent Client Feedback & Service Ledger
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Every verified review and service critique is published openly with zero hidden filtering.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-2xl font-display font-bold font-mono-tabular flex items-center justify-end gap-1.5" style={{ color: 'var(--text-primary)' }}>
              <Star className="w-5 h-5 fill-current" style={{ color: 'var(--accent)' }} />
              <span>{avgRating ? avgRating.toFixed(2) : '—'}</span>
            </div>
            <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              {feedbacks.length} public review{feedbacks.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Transparent Public Feed */}
        <div className="lg:col-span-7 space-y-3">
          {feedbacks.length === 0 ? (
            <div className="p-6 rounded-xl border text-center text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              No feedback entries posted yet. Share the first transparent review on the right.
            </div>
          ) : (
            feedbacks.slice(0, 8).map((fb) => (
              <article
                key={fb.id}
                className="p-4 rounded-xl border space-y-2"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {fb.authorName}
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                    <span style={{ color: 'var(--text-secondary)' }}>{fb.specialistName}</span>
                    {fb.verifiedPurchase && (
                      <>
                        <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                        <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--accent)' }}>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verified {fb.bookingRef || 'Booking'}</span>
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5" aria-label={`${fb.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${star <= fb.rating ? 'fill-current' : 'opacity-25'}`}
                        style={{ color: 'var(--accent)' }}
                      />
                    ))}
                  </div>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  “{fb.comment}”
                </p>

                <div className="text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {new Date(fb.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </div>
              </article>
            ))
          )}
        </div>

        {/* Submit Public Feedback Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 p-5 rounded-xl border space-y-4"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--accent-soft)' }}
        >
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-sm font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
              Post Transparent Feedback
            </h3>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Rating
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`Rate ${n} stars`}
                  className="p-1.5 rounded-lg border cursor-pointer transition-colors"
                  style={{
                    borderColor: n <= rating ? 'var(--accent)' : 'var(--border-subtle)',
                    color: 'var(--accent)',
                  }}
                >
                  <Star className={`w-4 h-4 ${n <= rating ? 'fill-current' : 'opacity-30'}`} />
                </button>
              ))}
              <span className="text-xs font-mono-tabular ml-2" style={{ color: 'var(--text-primary)' }}>
                {rating}/5
              </span>
            </div>
          </div>

          <label className="block space-y-1 text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>Your Display Name</span>
            <input
              type="text"
              value={authorName || authUser?.displayName || ''}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your name"
              required
              className="w-full h-9 px-3 rounded-xl border bg-transparent text-xs outline-none"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>Specialist / Suite</span>
              <select
                value={specialistName}
                onChange={(e) => setSpecialistName(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border text-xs outline-none cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-solid)',
                  color: 'var(--text-primary)',
                }}
              >
                {specialists.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>Booking Ref (Optional)</span>
              <input
                type="text"
                list="vela-user-refs"
                value={bookingRef}
                onChange={(e) => setBookingRef(e.target.value)}
                placeholder="VEL-8421"
                className="w-full h-9 px-3 rounded-xl border bg-transparent text-xs font-mono-tabular outline-none"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <datalist id="vela-user-refs">
                {userBookingRefs.map((ref) => (
                  <option key={ref} value={ref} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>Public Review & Experience</span>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share honest feedback on scheduling clarity, specialist care, or consultation experience..."
              className="w-full p-3 rounded-xl border bg-transparent text-xs outline-none"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>

          {errorMsg && (
            <div className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              {successMsg}
            </div>
          )}

          {authUser ? (
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {submitting ? 'Publishing Feedback...' : 'Publish Transparent Feedback'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              Sign in with Google to Post Feedback
            </button>
          )}
        </form>
      </div>
    </section>
  );
};
