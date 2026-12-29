import type { UserProfile, VacationRequest } from '@/types/database';

export type VacationPerson = Pick<UserProfile, 'id' | 'nombre_completo' | 'email' | 'activo' | 'fecha_ingreso'>;
type VacationPeriod = Pick<VacationRequest, 'user_profile_id' | 'fecha_inicio' | 'fecha_fin' | 'estado'>;
type DayRange = [start: number, end: number];

const DAY_MS = 86_400_000;
const ecuadorDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Guayaquil',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getVacationToday(now = new Date()): string {
  return ecuadorDate.format(now);
}

export function getVacationYears(requests: readonly VacationPeriod[], currentYear: number): number[] {
  let first = currentYear;
  let last = currentYear;
  for (const request of requests) {
    first = Math.min(first, Number(request.fecha_inicio.slice(0, 4)));
    last = Math.max(last, Number(request.fecha_fin.slice(0, 4)));
  }
  return Array.from({ length: last - first + 1 }, (_, index) => last - index);
}

function dayIndex(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / DAY_MS;
}

function dateAt(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function isValidEmploymentDate(value: string, today = getVacationToday()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '0001-01-01' && value <= today &&
    Number.isFinite(dayIndex(value)) && dateAt(dayIndex(value)) === value;
}

// Keep the original day when possible; use February 28 in non-leap years.
function dateInMonth(date: string, year: number, month: number): string {
  const end = new Date(0);
  end.setUTCFullYear(year, month, 0);
  const start = new Date(0);
  start.setUTCFullYear(year, month - 1, Math.min(Number(date.slice(8)), end.getUTCDate()));
  return start.toISOString().split('T')[0];
}

export function getEmploymentPeriod(hired: string, asOf: string) {
  if (!isValidEmploymentDate(hired, asOf)) return null;
  const [hireYear, hireMonth] = hired.split('-').map(Number);
  const [referenceYear, referenceMonth] = asOf.split('-').map(Number);
  let year = referenceYear;
  if (dateInMonth(hired, year, hireMonth) > asOf) year--;
  const start = dateInMonth(hired, year, hireMonth);
  const nextAnniversary = dateInMonth(hired, year + 1, hireMonth);
  const end = dateAt(dayIndex(nextAnniversary) - 1);
  const years = year - hireYear;
  let months = (referenceYear - year) * 12 + referenceMonth - hireMonth;
  if (dateInMonth(hired, year, hireMonth + months) > asOf) months--;
  const days = dayIndex(asOf) - dayIndex(dateInMonth(hired, year, hireMonth + months));

  return { start, end, years, months, days, allowance: Math.min(30, 15 + Math.max(0, years - 5)) };
}

function countDays(ranges: DayRange[], firstDay: number, lastDay: number, todayIndex: number) {
  let taken = 0;
  let upcoming = 0;
  let countedThrough = firstDay - 1;

  // Merge overlapping requests implicitly so a person-day is only counted once.
  for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
    const firstUncounted = Math.max(start, countedThrough + 1);
    const lastUncounted = Math.min(end, lastDay);
    if (firstUncounted > lastUncounted) continue;
    taken += Math.max(0, Math.min(lastUncounted, todayIndex) - firstUncounted + 1);
    upcoming += Math.max(0, lastUncounted - Math.max(firstUncounted, todayIndex + 1) + 1);
    countedThrough = lastUncounted;
  }
  return { taken, upcoming };
}

function groupApproved(requests: readonly VacationPeriod[]) {
  const approvedByPerson = new Map<string, DayRange[]>();
  for (const request of requests) {
    if (request.estado !== 'aprobado') continue;
    const ranges = approvedByPerson.get(request.user_profile_id) ?? [];
    ranges.push([dayIndex(request.fecha_inicio), dayIndex(request.fecha_fin)]);
    approvedByPerson.set(request.user_profile_id, ranges);
  }
  return approvedByPerson;
}

export function summarizeVacations(
  people: readonly VacationPerson[],
  requests: readonly VacationPeriod[],
  year: number,
  today: string,
) {
  const firstDay = dayIndex(`${year}-01-01`);
  const lastDay = dayIndex(`${year}-12-31`);
  const todayIndex = dayIndex(today);
  const approvedByPerson = groupApproved(requests);

  const names = new Map(people.map(person => [person.id, person.nombre_completo || person.email]));
  const personIds = new Set([
    ...people.filter(person => person.activo).map(person => person.id),
    ...Array.from(approvedByPerson).filter(([, ranges]) => ranges.some(([start, end]) =>
      start <= lastDay && end >= firstDay,
    )).map(([id]) => id),
  ]);

  return Array.from(personIds, id => {
    const ranges = approvedByPerson.get(id) ?? [];
    const { taken, upcoming } = countDays(ranges, firstDay, lastDay, todayIndex);
    return { id, name: names.get(id) || 'Usuario', taken, upcoming };
  }).sort((a, b) => b.taken - a.taken || b.upcoming - a.upcoming || a.name.localeCompare(b.name, 'es'));
}

export function summarizeEmploymentVacations(
  people: readonly VacationPerson[],
  requests: readonly VacationPeriod[],
  asOf: string,
  today: string,
) {
  const approvedByPerson = groupApproved(requests);
  const todayIndex = dayIndex(today);
  return people.flatMap(person => {
    const hired = person.fecha_ingreso;
    if (hired && hired > asOf) return [];
    const ranges = approvedByPerson.get(person.id) ?? [];
    const period = hired ? getEmploymentPeriod(hired, asOf) : null;
    const usage = period ? countDays(ranges, dayIndex(period.start), dayIndex(period.end), todayIndex) : null;
    if (!person.activo && !usage?.taken && !usage?.upcoming) return [];

    return [{
      id: person.id,
      name: person.nombre_completo || person.email || 'Usuario',
      hired,
      period,
      taken: usage?.taken ?? null,
      upcoming: usage?.upcoming ?? null,
      balance: period && usage ? period.allowance - usage.taken - usage.upcoming : null,
    }];
  }).sort((a, b) => Number(!!b.period) - Number(!!a.period) || a.name.localeCompare(b.name, 'es'));
}
