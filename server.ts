import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  sendBookingConfirmationEmail,
  sendCancellationEmail,
} from './server/emailService.ts';
import { SPECIALISTS } from './src/data/specialists.ts';
import type {
  Appointment,
  ConsultationMode,
  FeedbackEntry,
} from './src/types/appointment.ts';
import { ADMIN_EMAIL } from './src/utils/currency.ts';

dotenv.config();

function resolveProjectId(): string {
  const fromEnv = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Ignore missing config file
  }
  return '';
}

const PORT = Number(process.env.PORT) || 3000;
const FIREBASE_PROJECT_ID = resolveProjectId();
const ADMIN_LOWER = (process.env.ADMIN_EMAIL || ADMIN_EMAIL).trim().toLowerCase();

const APPOINTMENTS_FILE = path.resolve(
  process.cwd(),
  process.env.APPOINTMENTS_DATA_FILE || './data/appointments.json',
);
const FEEDBACKS_FILE = path.resolve(
  process.cwd(),
  process.env.FEEDBACKS_DATA_FILE || './data/feedbacks.json',
);
const EMAIL_AUDIT_FILE = path.resolve(
  process.cwd(),
  process.env.EMAIL_AUDIT_DATA_FILE || './data/email_audit.json',
);

interface DecodedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

interface AuthedRequest extends Request {
  authUser?: DecodedFirebaseUser;
}

let cachedCerts: Record<string, string> = {};
let certsFetchedAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedCerts).length > 0 && now - certsFetchedAt < 3_600_000) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Failed to retrieve Google public certificates.');
  }
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsFetchedAt = now;
  return cachedCerts;
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<DecodedFirebaseUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token signature algorithm.');
  }
  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown Firebase signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const signature = base64UrlDecode(sigB64);
  if (!verifier.verify(cert, signature)) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer mismatch.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Firebase ID token expired.');
  }
  if (!payload.sub) {
    throw new Error('Missing subject in ID token.');
  }

  return {
    uid: payload.sub,
    email: String(payload.email || ''),
    emailVerified: Boolean(payload.email_verified),
    name: payload.name,
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google first.' });
    return;
  }
  try {
    const decoded = await verifyFirebaseIdToken(match[1]);
    if (!decoded.emailVerified) {
      res.status(403).json({ error: 'Verified Google email address is required.' });
      return;
    }
    req.authUser = decoded;
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid authentication token.',
    });
  }
}

function addDaysToYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map((v) => parseInt(v, 10));
  const base = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  base.setUTCDate(base.getUTCDate() + Math.max(1, days));
  const yy = base.getUTCFullYear();
  const mm = String(base.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(base.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function readJsonFile<T>(filePath: string, fallback: () => T[]): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch (err) {
    console.warn(`Could not read ${filePath}, using seed data:`, err);
  }
  return fallback();
}

function writeJsonFile<T>(filePath: string, data: T[]): void {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn(`Could not persist ${filePath}:`, err);
  }
}

function normalizeAppointmentRecord(
  raw: Partial<Appointment> & { grandTotalBdt?: number; serviceFeeBdt?: number },
  idx: number,
): Appointment {
  const sp = SPECIALISTS.find((s) => s.id === raw.specialistId) || SPECIALISTS[idx % SPECIALISTS.length];
  const srv = sp.services.find((s) => s.id === raw.serviceId) || sp.services[0];
  const date = raw.date || addDaysToYmd(new Date().toISOString().slice(0, 10), 1);

  return {
    id: raw.id || `apt-norm-${idx + 1}`,
    ownerUid: raw.ownerUid || `seed-user-${idx + 1}`,
    referenceCode: raw.referenceCode || `VEL-${6000 + idx}`,
    specialistId: raw.specialistId || sp.id,
    specialistName: raw.specialistName || sp.name,
    specialistTitle: raw.specialistTitle || sp.title,
    specialistAvatar: sp.avatarUrl,
    category: raw.category || sp.category,
    serviceId: raw.serviceId || srv.id,
    serviceTitle: raw.serviceTitle || srv.title,
    durationMinutes: Number(raw.durationMinutes || srv.durationMinutes),
    priceBdt: Number(raw.priceBdt ?? raw.serviceFeeBdt ?? raw.grandTotalBdt ?? srv.priceBdt),
    date,
    timeSlot: raw.timeSlot || sp.dailySlots[0],
    timezone: raw.timezone || 'Asia/Dhaka',
    mode: raw.mode || sp.modes[0],
    suiteName: raw.suiteName || sp.suiteName,
    clientName: raw.clientName || 'Valued Client',
    clientEmail: raw.clientEmail || 'client@example.com',
    clientPhone: raw.clientPhone || '+880 1700-000000',
    emailStatus: raw.emailStatus || 'queued_preview',
    confirmationEmailSummary: raw.confirmationEmailSummary,
    notes: raw.notes || '',
    priority: raw.priority === 'Urgent' ? 'Urgent' : 'Standard',
    status: raw.status || 'upcoming',
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

function getSeedFeedbacks(): FeedbackEntry[] {
  return [
    {
      id: 'fb-seed-1',
      ownerUid: 'seed-user-1',
      authorName: 'Farhan Rahman',
      specialistName: SPECIALISTS[0].name,
      bookingRef: 'VEL-8421',
      rating: 5,
      comment:
        'Smooth specialist consultation booking with instant slot confirmation, 1-hour reminder, and email receipt.',
      verifiedPurchase: true,
      createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    },
    {
      id: 'fb-seed-2',
      ownerUid: 'seed-user-2',
      authorName: 'Nusrat Jahan',
      specialistName: SPECIALISTS[1].name,
      bookingRef: 'VEL-7194',
      rating: 5,
      comment:
        'Easy to compare specialists, pick an encrypted video slot, and export the .ics invite right into Apple Calendar.',
      verifiedPurchase: true,
      createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    },
    {
      id: 'fb-seed-3',
      ownerUid: 'seed-user-3',
      authorName: 'Tanvir Ahmed',
      specialistName: SPECIALISTS[3].name,
      bookingRef: 'VEL-6120',
      rating: 4,
      comment:
        'Great scheduling experience with Julian Ross. Rescheduling to a later slot took one click with zero double-booking.',
      verifiedPurchase: true,
      createdAt: new Date(Date.now() - 86_400_000).toISOString(),
    },
  ];
}

function getSeedAppointments(): Appointment[] {
  const today = new Date();
  const fmt = (offsetDays: number) => {
    const d = new Date(today.getTime() + offsetDays * 86_400_000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const d1 = fmt(1);
  const d2 = fmt(3);
  const d3 = fmt(-5);

  return [
    {
      id: 'apt-seed-1',
      ownerUid: 'seed-user-1',
      referenceCode: 'VEL-8421',
      specialistId: SPECIALISTS[0].id,
      specialistName: SPECIALISTS[0].name,
      specialistTitle: SPECIALISTS[0].title,
      specialistAvatar: SPECIALISTS[0].avatarUrl,
      category: SPECIALISTS[0].category,
      serviceId: SPECIALISTS[0].services[0].id,
      serviceTitle: SPECIALISTS[0].services[0].title,
      durationMinutes: SPECIALISTS[0].services[0].durationMinutes,
      priceBdt: SPECIALISTS[0].services[0].priceBdt,
      date: d1,
      timeSlot: '10:30 AM',
      timezone: 'Asia/Dhaka',
      mode: 'In-Person Studio',
      suiteName: SPECIALISTS[0].suiteName,
      clientName: 'Farhan Rahman',
      clientEmail: 'farhan.rahman@example.com',
      clientPhone: '+880 1711-234567',
      emailStatus: 'sent',
      notes: 'Annual preventive lipid & resting ECG evaluation.',
      priority: 'Standard',
      status: 'upcoming',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'apt-seed-2',
      ownerUid: 'seed-user-2',
      referenceCode: 'VEL-7194',
      specialistId: SPECIALISTS[1].id,
      specialistName: SPECIALISTS[1].name,
      specialistTitle: SPECIALISTS[1].title,
      specialistAvatar: SPECIALISTS[1].avatarUrl,
      category: SPECIALISTS[1].category,
      serviceId: SPECIALISTS[1].services[0].id,
      serviceTitle: SPECIALISTS[1].services[0].title,
      durationMinutes: SPECIALISTS[1].services[0].durationMinutes,
      priceBdt: SPECIALISTS[1].services[0].priceBdt,
      date: d2,
      timeSlot: '01:30 PM',
      timezone: 'Asia/Dhaka',
      mode: 'Encrypted Video',
      suiteName: SPECIALISTS[1].suiteName,
      clientName: 'Nusrat Jahan',
      clientEmail: 'nusrat.jahan@example.com',
      clientPhone: '+880 1812-998877',
      emailStatus: 'queued_preview',
      notes: 'Review holding structure and founder IP assignment.',
      priority: 'Urgent',
      status: 'upcoming',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'apt-seed-3',
      ownerUid: 'seed-user-3',
      referenceCode: 'VEL-5032',
      specialistId: SPECIALISTS[2].id,
      specialistName: SPECIALISTS[2].name,
      specialistTitle: SPECIALISTS[2].title,
      specialistAvatar: SPECIALISTS[2].avatarUrl,
      category: SPECIALISTS[2].category,
      serviceId: SPECIALISTS[2].services[1].id,
      serviceTitle: SPECIALISTS[2].services[1].title,
      durationMinutes: SPECIALISTS[2].services[1].durationMinutes,
      priceBdt: SPECIALISTS[2].services[1].priceBdt,
      date: d3,
      timeSlot: '02:15 PM',
      timezone: 'Asia/Dhaka',
      mode: 'In-Person Studio',
      suiteName: SPECIALISTS[2].suiteName,
      clientName: 'Tanvir Ahmed',
      clientEmail: 'tanvir.ahmed@example.com',
      clientPhone: '+880 1914-556677',
      emailStatus: 'sent',
      notes: 'Completed seasonal sleep & cortisol check-in.',
      priority: 'Standard',
      status: 'completed',
      createdAt: new Date(Date.now() - 5 * 86_400_000).toISOString(),
    },
  ];
}

let appointmentsStore: Appointment[] = readJsonFile<Partial<Appointment>>(
  APPOINTMENTS_FILE,
  getSeedAppointments,
).map((apt, idx) => normalizeAppointmentRecord(apt, idx));
let feedbacksStore: FeedbackEntry[] = readJsonFile<FeedbackEntry>(FEEDBACKS_FILE, getSeedFeedbacks);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: process.env.APP_NAME || 'Vela Appointments',
      currency: 'BDT',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/specialists', (_req, res) => {
    res.json(SPECIALISTS);
  });

  // Public slot locks (anonymized) or authenticated user's own appointments
  app.get('/api/appointments', async (req: AuthedRequest, res) => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match) {
      try {
        const decoded = await verifyFirebaseIdToken(match[1]);
        if (decoded.emailVerified && decoded.email.toLowerCase() === ADMIN_LOWER) {
          res.json(appointmentsStore);
          return;
        }
        if (decoded.emailVerified) {
          res.json(
            appointmentsStore.filter(
              (a) => a.ownerUid === decoded.uid || a.clientEmail.toLowerCase() === decoded.email.toLowerCase(),
            ),
          );
          return;
        }
      } catch {
        // Fall through to anonymized slot locks
      }
    }
    res.json(
      appointmentsStore.map((a) => ({
        ...a,
        clientName: 'Reserved Client',
        clientEmail: '',
        clientPhone: '',
      })),
    );
  });

  app.post('/api/appointments', requireAuth, async (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    const body = req.body as Partial<Appointment>;

    if (
      !body.specialistId ||
      !body.serviceId ||
      !body.date ||
      !body.timeSlot ||
      !body.clientName ||
      !body.clientEmail
    ) {
      res.status(400).json({
        error: 'Specialist, service package, date, time slot, full name, and email are required.',
      });
      return;
    }

    const conflict = appointmentsStore.find(
      (a) =>
        a.status === 'upcoming' &&
        a.specialistId === body.specialistId &&
        a.date === body.date &&
        a.timeSlot === body.timeSlot,
    );
    if (conflict) {
      res.status(409).json({
        error: `The ${body.timeSlot} slot on ${body.date} is already reserved. Please select another time.`,
      });
      return;
    }

    const specialist = SPECIALISTS.find((s) => s.id === body.specialistId);
    const service = specialist?.services.find((srv) => srv.id === body.serviceId);
    if (!specialist || !service) {
      res.status(404).json({ error: 'Specialist or service package not found.' });
      return;
    }

    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const nowIso = new Date().toISOString();
    const aptId = `apt-${Date.now()}-${randomNum}`;
    const referenceCode = `VEL-${randomNum}`;

    const created: Appointment = {
      id: aptId,
      ownerUid: caller.uid,
      referenceCode,
      specialistId: specialist.id,
      specialistName: specialist.name,
      specialistTitle: specialist.title,
      specialistAvatar: specialist.avatarUrl,
      category: specialist.category,
      serviceId: service.id,
      serviceTitle: service.title,
      durationMinutes: service.durationMinutes,
      priceBdt: service.priceBdt,
      date: body.date,
      timeSlot: body.timeSlot,
      timezone: (body.timezone || 'Asia/Dhaka').slice(0, 64),
      mode: (body.mode as ConsultationMode) || specialist.modes[0],
      suiteName: specialist.suiteName,
      clientName: body.clientName.trim().slice(0, 120),
      clientEmail: body.clientEmail.trim().slice(0, 160),
      clientPhone: (body.clientPhone || '').trim().slice(0, 40),
      emailStatus: 'queued_preview',
      notes: (body.notes || '').trim().slice(0, 1000),
      priority: body.priority === 'Urgent' ? 'Urgent' : 'Standard',
      status: 'upcoming',
      createdAt: nowIso,
    };

    const emailResult = await sendBookingConfirmationEmail(created);
    created.emailStatus = emailResult.status;
    created.emailMessageId = emailResult.messageId;
    created.emailPreviewUrl = emailResult.previewUrl;
    created.emailTransportMode = emailResult.transportMode;
    created.confirmationEmailSummary = emailResult.text;

    appointmentsStore = [created, ...appointmentsStore];

    const emailAuditEntries = readJsonFile<Record<string, unknown>>(EMAIL_AUDIT_FILE, () => []);
    emailAuditEntries.unshift({
      id: `mail-${Date.now()}`,
      appointmentId: created.id,
      referenceCode: created.referenceCode,
      to: created.clientEmail,
      subject: emailResult.subject,
      status: emailResult.status,
      transportMode: emailResult.transportMode,
      messageId: emailResult.messageId || null,
      previewUrl: emailResult.previewUrl || null,
      dispatchedAt: emailResult.dispatchedAt,
    });
    writeJsonFile(EMAIL_AUDIT_FILE, emailAuditEntries.slice(0, 200));
    writeJsonFile(APPOINTMENTS_FILE, appointmentsStore);

    res.status(201).json(created);
  });

  app.patch('/api/appointments/:id', requireAuth, (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    const isAdminCaller = caller.email.toLowerCase() === ADMIN_LOWER && caller.emailVerified;
    const { id } = req.params;
    const index = appointmentsStore.findIndex((a) => a.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }

    const existing = appointmentsStore[index];
    if (!isAdminCaller && existing.ownerUid !== caller.uid) {
      res.status(403).json({ error: 'Not authorized to update this appointment.' });
      return;
    }

    const updates = req.body as Partial<Appointment>;

    if (updates.date || updates.timeSlot) {
      const nextDate = updates.date ?? existing.date;
      const nextSlot = updates.timeSlot ?? existing.timeSlot;
      const conflict = appointmentsStore.find(
        (a) =>
          a.id !== id &&
          a.status === 'upcoming' &&
          a.specialistId === existing.specialistId &&
          a.date === nextDate &&
          a.timeSlot === nextSlot,
      );
      if (conflict) {
        res.status(409).json({
          error: `The ${nextSlot} slot on ${nextDate} is already reserved.`,
        });
        return;
      }
    }

    const updated: Appointment = {
      ...existing,
      date: updates.date ?? existing.date,
      timeSlot: updates.timeSlot ?? existing.timeSlot,
      mode: updates.mode ?? existing.mode,
      notes: updates.notes ?? existing.notes,
      status: updates.status ?? existing.status,
      priority: updates.priority ?? existing.priority,
    };

    appointmentsStore = [
      ...appointmentsStore.slice(0, index),
      updated,
      ...appointmentsStore.slice(index + 1),
    ];

    writeJsonFile(APPOINTMENTS_FILE, appointmentsStore);
    res.json(updated);
  });

  app.delete('/api/appointments/:id', requireAuth, async (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    const isAdminCaller = caller.email.toLowerCase() === ADMIN_LOWER && caller.emailVerified;
    const { id } = req.params;
    const index = appointmentsStore.findIndex((a) => a.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    const existing = appointmentsStore[index];
    if (!isAdminCaller && existing.ownerUid !== caller.uid) {
      res.status(403).json({ error: 'Not authorized to cancel this appointment.' });
      return;
    }

    const cancelled: Appointment = {
      ...existing,
      status: 'cancelled',
    };
    appointmentsStore = [
      ...appointmentsStore.slice(0, index),
      cancelled,
      ...appointmentsStore.slice(index + 1),
    ];

    await sendCancellationEmail(cancelled);

    writeJsonFile(APPOINTMENTS_FILE, appointmentsStore);
    res.json(cancelled);
  });

  // Transparent Client Feedback (Publicly Readable)
  app.get('/api/feedback', (_req, res) => {
    res.json(feedbacksStore);
  });

  app.post('/api/feedback', requireAuth, (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    const body = req.body as Partial<FeedbackEntry>;
    const comment = (body.comment || '').trim();
    const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating || 5))));
    if (comment.length < 5) {
      res.status(400).json({ error: 'Feedback comment must be at least 5 characters.' });
      return;
    }

    const ref = (body.bookingRef || '').trim().slice(0, 24);
    const verifiedPurchase = Boolean(
      ref && appointmentsStore.some((a) => a.referenceCode === ref && a.ownerUid === caller.uid),
    );

    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      ownerUid: caller.uid,
      authorName: (body.authorName || caller.name || 'Verified Client').trim().slice(0, 120),
      specialistName: (body.specialistName || SPECIALISTS[0].name).trim().slice(0, 120),
      bookingRef: ref,
      rating,
      comment: comment.slice(0, 800),
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };
    feedbacksStore = [entry, ...feedbacksStore];
    writeJsonFile(FEEDBACKS_FILE, feedbacksStore);
    res.status(201).json(entry);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vela Appointments server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
