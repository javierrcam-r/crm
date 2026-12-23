'use client';

import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarClock, Loader2, Search, Users } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import { normalizeText } from '@/lib/search';
import { getVacationToday, getVacationYears, summarizeVacations, type VacationPerson } from '@/lib/vacation-summary';
import type { VacationRequest } from '@/types/database';

interface AnnualVacationSummaryProps {
  people: VacationPerson[];
  requests: VacationRequest[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}

const formatNumber = new Intl.NumberFormat('es-EC').format;

export default function AnnualVacationSummary({ people, requests, loading, failed, onRetry }: AnnualVacationSummaryProps) {
  const today = getVacationToday();
  const currentYear = Number(today.slice(0, 4));
  const [selectedYear, setSelectedYear] = useState<number>();
  const [search, setSearch] = useState('');
  const years = useMemo(() => getVacationYears(requests, currentYear), [requests, currentYear]);
  const year = selectedYear !== undefined && years.includes(selectedYear) ? selectedYear : currentYear;
  const summary = useMemo(() => summarizeVacations(people, requests, year, today), [people, requests, year, today]);
  const searchWords = normalizeText(search).split(/\s+/);
  const visiblePeople = summary.filter(({ name }) => {
    const normalizedName = normalizeText(name);
    return searchWords.every(word => normalizedName.includes(word));
  });

  const metrics = [
    { label: 'Días tomados', value: summary.reduce((sum, person) => sum + person.taken, 0), icon: CalendarCheck, color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
    { label: 'Días programados', value: summary.reduce((sum, person) => sum + person.upcoming, 0), icon: CalendarClock, color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' },
    { label: 'Personas con días tomados', value: summary.filter(person => person.taken > 0).length, icon: Users, color: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300' },
  ];

  return (
    <section aria-labelledby="annual-vacation-heading" aria-busy={loading}>
      <Card className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Supervisión</p>
            <h2 id="annual-vacation-heading" className="mt-1 text-xl font-bold text-gray-900 dark:text-white">Resumen anual de vacaciones</h2>
            <p className="mt-1 max-w-prose text-sm text-gray-600 dark:text-gray-300">
              Solo vacaciones aprobadas. Se cuentan días calendario del año elegido, sin duplicar fechas.
            </p>
          </div>
          <div className="w-full sm:w-40">
            <label htmlFor="vacation-summary-year" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">Año</label>
            <Select
              id="vacation-summary-year"
              value={year}
              onChange={event => setSelectedYear(Number(event.target.value))}
              options={years.map(value => ({ value: String(value), label: String(value) }))}
              disabled={loading || failed}
            />
          </div>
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
                    <dd className="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{formatNumber(value)}</dd>
                  </div>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-white/10">
              <div>
                <h3 id="vacation-people-heading" className="font-semibold text-gray-900 dark:text-white">Días por persona</h3>
                <p className="text-sm text-gray-600 dark:text-gray-300">Tomados hasta hoy · Programados después de hoy</p>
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
            {visiblePeople.length === 0 ? (
              <p role="status" className="py-6 text-center text-sm text-gray-600 dark:text-gray-300">
                {search.trim() ? 'No se encontraron personas con ese nombre.' : 'No hay colaboradores para mostrar en este año.'}
              </p>
            ) : (
              <div className="max-h-96 overflow-auto rounded-xl border border-gray-200 dark:border-white/10">
                <table aria-labelledby="vacation-people-heading" className="w-full text-sm">
                  <thead className="sticky top-0 bg-gray-100 text-gray-700 dark:bg-dark-600 dark:text-gray-200">
                    <tr>
                      <th scope="col" className="px-3 py-3 text-left font-semibold sm:px-4">Persona</th>
                      <th scope="col" className="px-3 py-3 text-right font-semibold sm:px-4">Tomados</th>
                      <th scope="col" className="px-3 py-3 text-right font-semibold sm:px-4">Programados</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                    {visiblePeople.map(({ id, name, taken, upcoming }) => (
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
