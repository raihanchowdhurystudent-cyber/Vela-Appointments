import type { Appointment } from '../types/appointment';

function parseSlotTo24Hour(timeSlot: string): { hour: number; minute: number } {
  const match = timeSlot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return { hour: 9, minute: 0 };
  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return { hour, minute };
}

function formatIcsUtcDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

export function downloadAppointmentIcs(apt: Appointment): void {
  const [y, m, d] = apt.date.split('-').map((v) => parseInt(v, 10));
  const { hour, minute } = parseSlotTo24Hour(apt.timeSlot);
  const start = new Date(y, (m || 1) - 1, d || 1, hour, minute, 0);
  const end = new Date(start.getTime() + apt.durationMinutes * 60_000);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vela Appointments//Scheduling Studio//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${apt.referenceCode}@vela-appointments.app`,
    `DTSTAMP:${formatIcsUtcDate(new Date())}`,
    `DTSTART:${formatIcsUtcDate(start)}`,
    `DTEND:${formatIcsUtcDate(end)}`,
    `SUMMARY:${apt.serviceTitle} — ${apt.specialistName}`,
    `LOCATION:${apt.mode === 'In-Person Studio' ? apt.suiteName : apt.mode}`,
    `DESCRIPTION:Reference: ${apt.referenceCode}\\nMode: ${apt.mode}\\nClient: ${apt.clientName}\\nNotes: ${apt.notes || 'None'}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${apt.referenceCode}-${apt.date}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAppointmentsCsv(appointments: Appointment[]): void {
  const headers = [
    'Reference',
    'Status',
    'Date',
    'Time',
    'Specialist',
    'Service',
    'Duration (min)',
    'Fee (BDT)',
    'Mode',
    'Suite',
    'Client Name',
    'Email',
    'Phone',
    'Notes',
  ];
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const rows = appointments.map((a) =>
    [
      a.referenceCode,
      a.status,
      a.date,
      a.timeSlot,
      a.specialistName,
      a.serviceTitle,
      a.durationMinutes || 30,
      a.priceBdt || 0,
      a.mode,
      a.suiteName,
      a.clientName,
      a.clientEmail,
      a.clientPhone || '',
      a.notes || '',
    ]
      .map(escape)
      .join(','),
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vela-appointments-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
