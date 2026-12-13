import nodemailer, { type Transporter } from 'nodemailer';
import type { Appointment } from '../src/types/appointment.ts';
import { formatBdt } from '../src/utils/currency.ts';

export interface EmailDispatchResult {
  status: 'sent' | 'queued_preview';
  messageId?: string;
  previewUrl?: string;
  subject: string;
  text: string;
  html: string;
  dispatchedAt: string;
  transportMode: 'smtp' | 'ethereal' | 'preview';
  errorReason?: string;
}

function sanitizeHeaderValue(value: string): string {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

function isValidEmailAddress(email: string): boolean {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email);
}

function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildBookingConfirmationEmailContent(
  apt: Appointment,
): { subject: string; text: string; html: string } {
  const subject = sanitizeHeaderValue(
    `Vela Specialist Appointment Confirmed #${apt.referenceCode} · ${apt.specialistName}`,
  );

  const text = [
    `Dear ${apt.clientName},`,
    '',
    `Your specialist appointment has been confirmed. Here are your consultation details:`,
    '',
    `• Booking Reference: ${apt.referenceCode}`,
    `• Specialist: ${apt.specialistName} (${apt.specialistTitle})`,
    `• Package: ${apt.serviceTitle} (${apt.durationMinutes} min)`,
    `• Consultation Fee: ${formatBdt(apt.priceBdt)} BDT`,
    `• Format & Location: ${apt.mode} (${apt.suiteName})`,
    `• Date & Time: ${apt.date} at ${apt.timeSlot} (${apt.timezone})`,
    `• Priority: ${apt.priority}`,
    `• Contact Phone: ${apt.clientPhone || 'Not provided'}`,
    `• Notes: ${apt.notes || 'None'}`,
    '',
    `A 1-hour reminder is automatically scheduled prior to your session start time.`,
    '',
    `Thank you for booking with Vela Appointments.`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;">
      <tr>
        <td style="padding:24px 28px;background:#3b0a12;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#fda4af;font-weight:600;">
            Vela Appointments · Specialist Booking Confirmation
          </div>
          <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">
            Appointment Confirmed (#${escapeHtml(apt.referenceCode)})
          </h1>
          <p style="margin:6px 0 0;font-size:13px;color:#ffe4e6;">
            ${escapeHtml(apt.specialistName)} · ${escapeHtml(apt.date)} at ${escapeHtml(apt.timeSlot)}
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#27272a;">
            Dear <strong>${escapeHtml(apt.clientName)}</strong>, your specialist consultation is reserved.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e4e4e7;">
            <tr>
              <td style="padding:8px 14px;font-size:13px;color:#52525b;border-bottom:1px solid #f4f4f5;">Specialist</td>
              <td style="padding:8px 14px;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #f4f4f5;">${escapeHtml(apt.specialistName)}</td>
            </tr>
            <tr>
              <td style="padding:8px 14px;font-size:13px;color:#52525b;border-bottom:1px solid #f4f4f5;">Package</td>
              <td style="padding:8px 14px;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #f4f4f5;">${escapeHtml(apt.serviceTitle)} (${escapeHtml(apt.durationMinutes)} min)</td>
            </tr>
            <tr>
              <td style="padding:8px 14px;font-size:13px;color:#52525b;border-bottom:1px solid #f4f4f5;">Date &amp; Time</td>
              <td style="padding:8px 14px;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #f4f4f5;">${escapeHtml(apt.date)} · ${escapeHtml(apt.timeSlot)} (${escapeHtml(apt.timezone)})</td>
            </tr>
            <tr>
              <td style="padding:8px 14px;font-size:13px;color:#52525b;border-bottom:1px solid #f4f4f5;">Format &amp; Suite</td>
              <td style="padding:8px 14px;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #f4f4f5;">${escapeHtml(apt.mode)} · ${escapeHtml(apt.suiteName)}</td>
            </tr>
            <tr>
              <td style="padding:10px 14px;font-size:13px;font-weight:700;">Consultation Fee</td>
              <td style="padding:10px 14px;font-size:15px;font-weight:700;text-align:right;font-family:monospace;color:#881337;">${escapeHtml(formatBdt(apt.priceBdt))} BDT</td>
            </tr>
          </table>
          ${apt.notes ? `<p style="margin:14px 0 0;font-size:12px;color:#52525b;"><strong>Notes:</strong> ${escapeHtml(apt.notes)}</p>` : ''}
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export function getSmtpTransportConfigSummary() {
  const hasHost = Boolean(process.env.SMTP_HOST?.trim());
  const hasService = Boolean(process.env.SMTP_SERVICE?.trim());
  const hasCreds = Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
  const etherealEnabled = String(process.env.SMTP_USE_ETHEREAL || '').toLowerCase() === 'true';

  return {
    configured: (hasHost || hasService) && hasCreds,
    mode:
      (hasHost || hasService) && hasCreds
        ? 'smtp'
        : etherealEnabled
          ? 'ethereal'
          : 'preview',
    from:
      process.env.SMTP_FROM ||
      'Vela Appointments <no-reply@vela-appointments.app>',
  };
}

let cachedTransporter: {
  key: string;
  mode: 'smtp' | 'ethereal';
  transporter: Transporter;
} | null = null;

async function resolveTransporter(): Promise<{
  mode: 'smtp' | 'ethereal';
  transporter: Transporter;
} | null> {
  const smtpHost = process.env.SMTP_HOST?.trim() || '';
  const smtpService = process.env.SMTP_SERVICE?.trim() || '';
  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const smtpPass = process.env.SMTP_PASS?.trim() || '';
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpSecure = String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';

  if ((smtpHost || smtpService) && smtpUser && smtpPass) {
    const cacheKey = `smtp:${smtpService}:${smtpHost}:${smtpPort}:${smtpSecure}:${smtpUser}`;
    if (cachedTransporter?.key === cacheKey) {
      return { mode: 'smtp', transporter: cachedTransporter.transporter };
    }
    const transporter = nodemailer.createTransport({
      ...(smtpService ? { service: smtpService } : { host: smtpHost, port: smtpPort, secure: smtpSecure }),
      auth: { user: smtpUser, pass: smtpPass },
    });
    cachedTransporter = { key: cacheKey, mode: 'smtp', transporter };
    return { mode: 'smtp', transporter };
  }

  const useEthereal = String(process.env.SMTP_USE_ETHEREAL || '').toLowerCase() === 'true';
  if (useEthereal) {
    if (cachedTransporter?.mode === 'ethereal') {
      return { mode: 'ethereal', transporter: cachedTransporter.transporter };
    }
    const testAccount = await nodemailer.createTestAccount();
    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
    cachedTransporter = {
      key: `ethereal:${testAccount.user}`,
      mode: 'ethereal',
      transporter,
    };
    return { mode: 'ethereal', transporter };
  }

  return null;
}

export async function sendBookingConfirmationEmail(
  apt: Appointment,
): Promise<EmailDispatchResult> {
  const { subject, text, html } = buildBookingConfirmationEmailContent(apt);
  const dispatchedAt = new Date().toISOString();
  const recipient = sanitizeHeaderValue(apt.clientEmail);

  if (!isValidEmailAddress(recipient)) {
    return {
      status: 'queued_preview',
      subject,
      text,
      html,
      dispatchedAt,
      transportMode: 'preview',
      errorReason: 'Invalid recipient email address',
    };
  }

  try {
    const resolved = await resolveTransporter();
    if (!resolved) {
      return {
        status: 'queued_preview',
        subject,
        text,
        html,
        dispatchedAt,
        transportMode: 'preview',
      };
    }

    const fromAddress =
      sanitizeHeaderValue(process.env.SMTP_FROM || '') ||
      (process.env.SMTP_USER
        ? `Vela Appointments <${sanitizeHeaderValue(process.env.SMTP_USER)}>`
        : 'Vela Appointments <no-reply@vela-appointments.app>');

    const info = await resolved.transporter.sendMail({
      from: fromAddress,
      to: recipient,
      subject,
      text,
      html,
    });

    const previewUrl =
      resolved.mode === 'ethereal'
        ? nodemailer.getTestMessageUrl(info) || undefined
        : undefined;

    return {
      status: 'sent',
      messageId: info.messageId,
      previewUrl,
      subject,
      text,
      html,
      dispatchedAt,
      transportMode: resolved.mode,
    };
  } catch (err) {
    console.warn('Nodemailer sendBookingConfirmationEmail fallback to preview:', err);
    return {
      status: 'queued_preview',
      subject,
      text,
      html,
      dispatchedAt,
      transportMode: 'preview',
      errorReason: err instanceof Error ? err.message : 'SMTP transport error',
    };
  }
}

export async function sendCancellationEmail(apt: Appointment): Promise<EmailDispatchResult> {
  const dispatchedAt = new Date().toISOString();
  const recipient = sanitizeHeaderValue(apt.clientEmail);
  const subject = sanitizeHeaderValue(
    `Vela Specialist Appointment Cancelled #${apt.referenceCode}`,
  );
  const text = [
    `Dear ${apt.clientName},`,
    '',
    `Your specialist appointment #${apt.referenceCode} with ${apt.specialistName} (${apt.date} · ${apt.timeSlot}) has been cancelled.`,
    `If you would like to rebook another time slot, please visit Vela Appointments.`,
  ].join('\n');
  const html = `<p>Dear <strong>${escapeHtml(apt.clientName)}</strong>,</p><p>Your specialist appointment <strong>#${escapeHtml(apt.referenceCode)}</strong> with ${escapeHtml(apt.specialistName)} (${escapeHtml(apt.date)} at ${escapeHtml(apt.timeSlot)}) has been cancelled.</p>`;

  if (!isValidEmailAddress(recipient)) {
    return { status: 'queued_preview', subject, text, html, dispatchedAt, transportMode: 'preview' };
  }

  try {
    const resolved = await resolveTransporter();
    if (!resolved) {
      return { status: 'queued_preview', subject, text, html, dispatchedAt, transportMode: 'preview' };
    }
    const fromAddress =
      sanitizeHeaderValue(process.env.SMTP_FROM || '') ||
      'Vela Appointments <no-reply@vela-appointments.app>';
    const info = await resolved.transporter.sendMail({ from: fromAddress, to: recipient, subject, text, html });
    return {
      status: 'sent',
      messageId: info.messageId,
      previewUrl: resolved.mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) || undefined : undefined,
      subject,
      text,
      html,
      dispatchedAt,
      transportMode: resolved.mode,
    };
  } catch {
    return { status: 'queued_preview', subject, text, html, dispatchedAt, transportMode: 'preview' };
  }
}
