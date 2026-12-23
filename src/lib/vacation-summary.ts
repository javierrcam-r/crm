import type { UserProfile, VacationRequest } from '@/types/database';

export type VacationPerson = Pick<UserProfile, 'id' | 'nombre_completo' | 'email' | 'activo'>;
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

export function summarizeVacations(
  people: readonly VacationPerson[],
  requests: readonly VacationPeriod[],
  year: number,
  today: string,
) {
  const firstDay = dayIndex(`${year}-01-01`);
  const lastDay = dayIndex(`${year}-12-31`);
  const todayIndex = dayIndex(today);
  const approvedByPerson = new Map<string, DayRange[]>();

  for (const request of requests) {
    if (request.estado !== 'aprobado') continue;
    const start = Math.max(firstDay, dayIndex(request.fecha_inicio));
    const end = Math.min(lastDay, dayIndex(request.fecha_fin));
    if (start > end) continue;

    const ranges = approvedByPerson.get(request.user_profile_id) ?? [];
    ranges.push([start, end]);
    approvedByPerson.set(request.user_profile_id, ranges);
  }

  const names = new Map(people.map(person => [person.id, person.nombre_completo || person.email]));
  const personIds = new Set([
    ...people.filter(person => person.activo).map(person => person.id),
    ...approvedByPerson.keys(),
  ]);

  return Array.from(personIds, id => {
    const ranges = approvedByPerson.get(id) ?? [];
    let taken = 0;
    let upcoming = 0;
    let countedThrough = firstDay - 1;

    // Merge overlapping requests implicitly so a person-day is only counted once.
    for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
      const firstUncounted = Math.max(start, countedThrough + 1);
      if (firstUncounted > end) continue;
      taken += Math.max(0, Math.min(end, todayIndex) - firstUncounted + 1);
      upcoming += Math.max(0, end - Math.max(firstUncounted, todayIndex + 1) + 1);
      countedThrough = end;
    }

    return { id, name: names.get(id) || 'Usuario', taken, upcoming };
  }).sort((a, b) => b.taken - a.taken || b.upcoming - a.upcoming || a.name.localeCompare(b.name, 'es'));
}
