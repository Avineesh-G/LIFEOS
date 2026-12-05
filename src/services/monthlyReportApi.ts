import { auth } from '../firebase';

const DEFAULT_API_ORIGIN = 'https://lifeos-gujjeti-avineeshs-projects.vercel.app';

export interface PreviousMonthLabel {
  monthKey: string;
  monthName: string;
  shortMonthName: string;
  year: number;
}

export interface SendPreviousReportResult {
  ok: boolean;
  monthKey?: string;
  monthName?: string;
  year?: number;
  attachmentFilename?: string;
  recipientEmail?: string;
  messageId?: string;
  error?: string;
  statusCode?: number;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function getPreviousMonthLabel(referenceDate: Date = new Date(), timeZone?: string): PreviousMonthLabel {
  let year = referenceDate.getFullYear();
  let month = referenceDate.getMonth() + 1;

  try {
    const resolvedTz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: resolvedTz,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(referenceDate);
    const y = Number(parts.find((p) => p.type === 'year')?.value);
    const m = Number(parts.find((p) => p.type === 'month')?.value);
    if (y && m) {
      year = y;
      month = m;
    }
  } catch {
    // Fallback to local Date values above
  }

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  return {
    monthKey: `${prevYear}-${String(prevMonth).padStart(2, '0')}`,
    monthName: MONTH_NAMES[prevMonth - 1],
    shortMonthName: SHORT_MONTH_NAMES[prevMonth - 1],
    year: prevYear,
  };
}

function getApiBaseUrl(): string {
  const envOrigin = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_ORIGIN;
  if (envOrigin && envOrigin.trim()) {
    return envOrigin.trim().replace(/\/+$/, '');
  }
  return DEFAULT_API_ORIGIN;
}

export async function requestPreviousMonthReportEmail(): Promise<SendPreviousReportResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      error: 'You appear to be offline. Connect to the internet and try again.',
    };
  }

  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    return {
      ok: false,
      error: 'Please sign in with your Google account to send your report email.',
    };
  }

  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch(`${getApiBaseUrl()}/api/send-previous-report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({}),
    });

    const payload = (await res.json().catch(() => ({}))) as SendPreviousReportResult;
    if (!res.ok || !payload.ok) {
      return {
        ok: false,
        statusCode: res.status,
        error: payload.error || `Failed to send email (HTTP ${res.status}).`,
      };
    }

    return payload;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network request failed while sending report email.';
    return {
      ok: false,
      error: msg,
    };
  }
}

