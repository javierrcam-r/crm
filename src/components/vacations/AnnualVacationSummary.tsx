'use client';

import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarClock, Loader2, Search, Users } from 'lucide-react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import { normalizeText } from '@/lib/search';
import { getVacationToday, getVacationYears, summarizeEmploymentVacations, summarizeVacations, type VacationPerson } from '@/lib/vacation-summary';
import type { VacationRequest } from '@/types/database';

interface AnnualVacationSummaryProps {
  people: VacationPerson[];
  requests: VacationRequest[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}

const formatNumber = new Intl.NumberFormat('es-EC').format;
const formatDate = (date: string) => date.split('-').reverse().join('/');
const formatTenure = ({ years, months, days }: { years: number; months: number; days: number }) =>
  [
    years ? `${years} ${years === 1 ? 'año' : 'años'}` : '',
    months ? `${months} ${months === 1 ? 'mes' : 'meses'}` : '',
    !years && (days || !months) ? `${days} ${days === 1 ? 'día' : 'días'}` : '',
  ].filter(Boolean).join(', ');

export default function AnnualVacationSummary({ people, requests, loading, failed, onRetry }: AnnualVacationSummaryProps) {
  const today = getVacationToday();
  const currentYear = Number(today.slice(0, 4));
  const [view, setView] = useState<'employment' | 'calendar'>('employment');
  const [employmentYear, setEmploymentYear] = useState<number>();
  const [calendarYear, setCalendarYear] = useState<number>();
  const [search, setSearch] = useState('');
  const calendarYears = useMemo(() => getVacationYears(requests, currentYear), [requests, currentYear]);
  const employmentYears = useMemo(() => {
    const first = people.reduce((year, person) => person.fecha_ingreso
      ? Math.min(year, Number(person.fecha_ingreso.slice(0, 4)))
      : year, currentYear);
    return Array.from({ length: currentYear - first + 1 }, (_, index) => currentYear - index);
  }, [people, currentYear]);
  const isEmployment = view === 'employment';
  const years = isEmployment ? employmentYears : calendarYears;
  const selectedYear = isEmployment ? employmentYear : calendarYear;
  const year = selectedYear !== undefined && years.includes(selectedYear) ? selectedYear : currentYear;
  const referenceDate = year === currentYear ? today : `${year}-12-31`;
  const annualSummary = useMemo(() => isEmployment ? [] : summarizeVacations(people, requests, year, today),
    [isEmployment, people, requests, year, today]);
  const employmentSummary = useMemo(() => isEmployment ? summarizeEmploymentVacations(people, requests, referenceDate, today) : [],
    [isEmployment, people, requests, referenceDate, today]);
  const summary = isEmployment ? employmentSummary : annualSummary;
  const searchWords = normalizeText(search).split(/\s+/);
  const matchesSearch = ({ name }: { name: string }) => {
    const normalizedName = normalizeText(name);
    return searchWords.every(word => normalizedName.includes(word));
  };
  const visibleAnnual = annualSummary.filter(matchesSearch);
  const visibleEmployment = employmentSummary.filter(matchesSearch);
  const missingDates = employmentSummary.filter(person => !person.hired).length;

  const metrics = [
    { label: 'Días tomados', value: summary.reduce((sum, person) => sum + (person.taken ?? 0), 0), icon: CalendarCheck, color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
    { label: 'Días programados', value: summary.reduce((sum, person) => sum + (person.upcoming ?? 0), 0), icon: CalendarClock, color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' },
    { label: 'Personas con días tomados', value: summary.filter(person => (person.taken ?? 0) > 0).length, icon: Users, color: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300' },
  ];

  return (
    <section aria-labelledby="annual-vacation-heading" aria-busy={loading}>
      <Card className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Supervisión</p>
            <h2 id="annual-vacation-heading" className="mt-1 text-xl font-bold text-gray-900 dark:text-white">Resumen anual de vacaciones</h2>
            <p className="mt-1 max-w-prose text-sm text-gray-600 dark:text-gray-300">
              {isEmployment
                ? `Cada período va de aniversario a aniversario. La antigüedad y el cupo se consultan al ${formatDate(referenceDate)}.`
                : 'Solo vacaciones aprobadas. Se cuentan días calendario del año elegido, sin duplicar fechas.'}
            </p>
          </div>
          <div className="w-full sm:w-40">
            <label htmlFor="vacation-summary-year" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">Año</label>
            <Select
              id="vacation-summary-year"
              value={year}
              onChange={event => (isEmployment ? setEmploymentYear : setCalendarYear)(Number(event.target.value))}
              options={years.map(value => ({ value: String(value), label: String(value) }))}
              disabled={loading || failed}
            />
          </div>
        </div>
        <div role="group" aria-label="Tipo de resumen" className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={isEmployment ? 'primary' : 'secondary'} aria-pressed={isEmployment} onClick={() => setView('employment')}>
            Período laboral
          </Button>
          <Button type="button" size="sm" variant={isEmployment ? 'secondary' : 'primary'} aria-pressed={!isEmployment} onClick={() => setView('calendar')}>
            Año calendario
          </Button>
        </div>

        {loading ? (
          <div role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-gray-600 dark:text-gray-300">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-500" aria-hidden="true" />
            Cargando resumen anual…
          </div>
        ) : failed ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-900/20">
            <p role="alert" className="mb-2 text-sm text-amber-900 dark:text-amber-200">No se pudo cargar el resumen de vacaciones.</p>
            <Button size="sm" variant="secondary" onClick={onRetry}>Reintentar</Button>
          </div>
        ) : (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              {metrics.map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-white/10 dark:bg-white/5">
                  <span className={`rounded-lg p-2 ${color}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <div>
                    <dt className="text-sm font-medium text-gray-600 dark:text-gray-300">{label}</dt>
                    <dd className="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
                      {isEmployment && !employmentSummary.some(person => person.period) ? '—' : formatNumber(value)}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-white/10">
              <div>
                <h3 id="vacation-people-heading" className="font-semibold text-gray-900 dark:text-white">{isEmployment ? 'Antigüedad y vacaciones por persona' : 'Días por persona'}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {isEmployment
                    ? 'Solo días calendario aprobados, sin duplicados. El saldo descuenta los días tomados y programados.'
                    : 'Tomados hasta hoy · Programados después de hoy'}
                </p>
                {isEmployment && (
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    Cupo: 15 días hasta cumplir 6 años. Desde entonces suma un día por año, hasta un máximo de 30.
                  </p>
                )}
              </div>
              <div className="w-full sm:w-60">
                <Input
                  type="search"
                  aria-label="Buscar persona"
                  placeholder="Buscar persona"
                  icon={<Search className="h-4 w-4" aria-hidden="true" />}
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                />
              </div>
            </div>
            {isEmployment && missingDates > 0 && (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Sin fecha de ingreso: {missingDates}. No se incluyen en los totales del período laboral.{' '}
                <Link href="/supervisores/vendedores" className="font-medium text-indigo-700 underline dark:text-indigo-300">Editar vendedores</Link>
              </p>
            )}
            {visibleAnnual.length === 0 && visibleEmployment.length === 0 ? (
              <p role="status" className="py-6 text-center text-sm text-gray-600 dark:text-gray-300">
                {search.trim() ? 'No se encontraron personas con ese nombre.' : 'No hay colaboradores para mostrar en este año.'}
              </p>
            ) : (
              <div className="max-h-96 overflow-auto rounded-xl border border-gray-200 dark:border-white/10">
                <table aria-labelledby="vacation-people-heading" className={`w-full text-sm ${isEmployment ? 'min-w-[875px]' : ''}`}>
                  <thead className="sticky top-0 bg-gray-100 text-gray-700 dark:bg-dark-600 dark:text-gray-200">
                    <tr>
                      <th scope="col" className="px-3 py-3 text-left font-semibold sm:px-4">Persona</th>
                      {isEmployment && (
                        <>
                          <th scope="col" className="px-3 py-3 text-left font-semibold">Ingreso</th>
                          <th scope="col" className="px-3 py-3 text-left font-semibold">Antigüedad</th>
                          <th scope="col" className="px-3 py-3 text-left font-semibold">Período laboral</th>
                          <th scope="col" className="px-3 py-3 text-right font-semibold">Cupo</th>
                        </>
                      )}
                      <th scope="col" className="px-3 py-3 text-right font-semibold sm:px-4">Tomados</th>
                      <th scope="col" className="px-3 py-3 text-right font-semibold sm:px-4">Programados</th>
                      {isEmployment && <th scope="col" className="px-3 py-3 text-right font-semibold">Saldo</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                    {visibleEmployment.map(({ id, name, hired, period, taken, upcoming, balance }) => (
                      <tr key={id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                        <th scope="row" className="px-3 py-2.5 text-left font-medium text-gray-900 dark:text-white sm:px-4">{name}</th>
                        <td className="whitespace-nowrap px-3 py-2.5 text-gray-700 dark:text-gray-200">{hired ? formatDate(hired) : 'Sin registrar'}</td>
                        <td className="px-3 py-2.5 text-gray-700 dark:text-gray-200">{period ? formatTenure(period) : '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-gray-700 dark:text-gray-200">{period ? `${formatDate(period.start)} – ${formatDate(period.end)}` : '—'}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">{period?.allowance ?? '—'}</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 sm:px-4">{taken ?? '—'}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200 sm:px-4">{upcoming ?? '—'}</td>
                        <td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${balance !== null && balance < 0 ? 'text-red-700 dark:text-red-300' : 'text-gray-900 dark:text-white'}`}>{balance ?? '—'}</td>
                      </tr>
                    ))}
                    {visibleAnnual.map(({ id, name, taken, upcoming }) => (
                      <tr key={id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                        <th scope="row" className="break-words px-3 py-2.5 text-left font-medium text-gray-900 dark:text-white sm:px-4">{name}</th>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 sm:px-4">{formatNumber(taken)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200 sm:px-4">{formatNumber(upcoming)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Card>
    </section>
  );
}
