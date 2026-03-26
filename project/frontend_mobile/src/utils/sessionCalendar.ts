export type CalendarSessionLike = {
  id: string;
  ue_code: string;
  is_distance: boolean;
  location_nom?: string | null;
  session_type: string;
  jour: string;
  start_time: string;
  end_time: string;
};

const LOCALE = "fr-BE";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function capitalize(value: string): string {
  if (value.length === 0) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function startOfMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

export function addMonths(value: Date, offset: number): Date {
  return new Date(value.getFullYear(), value.getMonth() + offset, 1);
}

export function parseCalendarDate(value?: string | null): Date | null {
  if (!value) return null;

  const datePart = value.split("T")[0] ?? value;
  const [yearRaw, monthRaw, dayRaw] = datePart.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);

  if ([year, month, day].every((part) => Number.isFinite(part))) {
    const parsed = new Date(year, month - 1, day);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  const fallback = new Date(value);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function formatCalendarDateKey(value: Date): string {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export function formatCalendarMonthLabel(value: Date): string {
  return capitalize(
    value.toLocaleDateString(LOCALE, {
      month: "long",
      year: "numeric"
    })
  );
}

export function formatCalendarDayLabel(value: Date): string {
  return capitalize(
    value.toLocaleDateString(LOCALE, {
      weekday: "long",
      day: "numeric",
      month: "long"
    })
  );
}

export function buildMonthDays(monthDate: Date): Date[] {
  const normalized = startOfMonth(monthDate);
  const year = normalized.getFullYear();
  const month = normalized.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1));
}

export function filterSessionsForMonth<T extends CalendarSessionLike>(sessions: T[], monthDate: Date): T[] {
  const normalized = startOfMonth(monthDate);
  const year = normalized.getFullYear();
  const month = normalized.getMonth();

  return sessions.filter((session) => {
    const parsed = parseCalendarDate(session.jour);
    return parsed ? parsed.getFullYear() === year && parsed.getMonth() === month : false;
  });
}

export function sortSessionsBySchedule<T extends CalendarSessionLike>(sessions: T[]): T[] {
  return [...sessions].sort((left, right) => {
    const leftDate = parseCalendarDate(left.jour)?.getTime() ?? 0;
    const rightDate = parseCalendarDate(right.jour)?.getTime() ?? 0;

    if (leftDate !== rightDate) return leftDate - rightDate;

    const startCompare = left.start_time.localeCompare(right.start_time);
    if (startCompare !== 0) return startCompare;

    const endCompare = left.end_time.localeCompare(right.end_time);
    if (endCompare !== 0) return endCompare;

    const ueCompare = left.ue_code.localeCompare(right.ue_code);
    if (ueCompare !== 0) return ueCompare;

    return left.id.localeCompare(right.id);
  });
}

export function groupSessionsByDay<T extends CalendarSessionLike>(sessions: T[]): Record<string, T[]> {
  return sortSessionsBySchedule(sessions).reduce<Record<string, T[]>>((accumulator, session) => {
    const parsed = parseCalendarDate(session.jour);
    if (!parsed) return accumulator;

    const key = formatCalendarDateKey(parsed);
    const bucket = accumulator[key] ?? [];
    bucket.push(session);
    accumulator[key] = bucket;
    return accumulator;
  }, {});
}

export function getTodayCalendarKey(now: Date = new Date()): string {
  return formatCalendarDateKey(now);
}
