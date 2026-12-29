'use client';

import { useEffect, useState } from 'react';
import {
  Users,
  Mail,
  Phone,
  Calendar,
  Pencil,
  UserCheck,
  UserX,
} from 'lucide-react';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { SALES_VENDOR_ROLES } from '@/lib/auth/roles';
import { getSupabaseClient } from '@/lib/supabase/client';
import { getVacationToday, isValidEmploymentDate } from '@/lib/vacation-summary';
import type { UserProfile } from '@/types/database';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';

export default function VendedoresListPage() {
  const { userProfile } = useAuth();
  const [vendedores, setVendedores] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [hireDate, setHireDate] = useState('');
  const [saving, setSaving] = useState(false);

  const canView = userProfile?.rol === 'admin' || userProfile?.rol === 'supervisor' || userProfile?.rol === 'supervisor_nivel1' || userProfile?.rol === 'supervisor_vendedor' || userProfile?.rol === 'supervisor_tecnico';

  useEffect(() => {
    if (canView) {
      loadVendedores();
    }
  }, [canView]);

  const loadVendedores = async () => {
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      
      const { data, error } = await supabase
        .from('users_profile')
        .select('*')
        .in('rol', SALES_VENDOR_ROLES)
        .order('nombre_completo');

      if (error) throw error;
      setVendedores(data || []);
    } catch (error) {
      console.error('Error cargando vendedores:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveHireDate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canView || !editing || saving) return;
    if (hireDate && !isValidEmploymentDate(hireDate)) {
      toast.error('Ingresa una fecha válida que no sea posterior a hoy.');
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await getSupabaseClient()
        .from('users_profile')
        .update({ fecha_ingreso: hireDate || null })
        .eq('id', editing.id)
        .in('rol', SALES_VENDOR_ROLES)
        .select('id, fecha_ingreso')
        .single();
      if (error) throw error;

      setVendedores(current => current.map(person => person.id === data.id
        ? { ...person, fecha_ingreso: data.fecha_ingreso }
        : person));
      setEditing(null);
      toast.success('Fecha de ingreso guardada');
    } catch (error) {
      console.error('Error guardando fecha de ingreso:', error);
      toast.error('No se pudo guardar la fecha de ingreso.');
    } finally {
      setSaving(false);
    }
  };

  if (!canView) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md text-center p-8">
          <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Acceso Denegado
          </h2>
          <p className="text-gray-600">
            Solo supervisores y administradores pueden ver esta página.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="h-6 w-6 sm:h-7 sm:w-7 text-indigo-600" />
            Vendedores
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            Lista de vendedores del equipo
          </p>
        </div>
        <Badge variant="blue">{vendedores.length} vendedores</Badge>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : vendedores.length === 0 ? (
        <Card className="text-center py-12">
          <Users className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No hay vendedores registrados</p>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {vendedores.map((vendedor) => (
            <Card key={vendedor.id} className="hover:shadow-md transition-shadow" padding="sm">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm sm:text-lg flex-shrink-0">
                  {vendedor.nombre_completo.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate text-sm sm:text-base">
                    {vendedor.nombre_completo}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-500">@{vendedor.username || vendedor.email?.split('@')[0]}</p>
                  
                  <div className="mt-2 sm:mt-3 space-y-1 text-xs sm:text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Mail className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{vendedor.email}</span>
                    </div>
                    {vendedor.telefono && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Phone className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400 flex-shrink-0" />
                        <span>{vendedor.telefono}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                      <Calendar className="h-4 w-4 flex-shrink-0 text-gray-400" aria-hidden="true" />
                      <span>Ingreso: {vendedor.fecha_ingreso ? format(parseISO(vendedor.fecha_ingreso), 'dd/MM/yyyy') : 'Sin registrar'}</span>
                    </div>
                  </div>

                  <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-2">
                    {vendedor.activo ? (
                      <Badge variant="green" className="flex items-center gap-1 text-[10px] sm:text-xs">
                        <UserCheck className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                        Activo
                      </Badge>
                    ) : (
                      <Badge variant="red" className="flex items-center gap-1 text-[10px] sm:text-xs">
                        <UserX className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                        Inactivo
                      </Badge>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={<Pencil className="h-3.5 w-3.5" />}
                      aria-label={`Editar fecha de ingreso de ${vendedor.nombre_completo}`}
                      onClick={() => {
                        setHireDate(vendedor.fecha_ingreso ?? '');
                        setEditing(vendedor);
                      }}
                    >
                      Editar ingreso
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal isOpen={!!editing} onClose={() => { if (!saving) setEditing(null); }} title="Editar vendedor">
        <form className="space-y-4" onSubmit={saveHireDate}>
          <p className="font-medium text-gray-900 dark:text-white">{editing?.nombre_completo}</p>
          <div>
            <label htmlFor="seller-hire-date" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">
              Fecha de ingreso
            </label>
            <Input
              id="seller-hire-date"
              type="date"
              min="0001-01-01"
              max={getVacationToday()}
              value={hireDate}
              onChange={event => setHireDate(event.target.value)}
              disabled={saving}
              aria-describedby="seller-hire-date-hint"
            />
            <p id="seller-hire-date-hint" className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Se usa para calcular la antigüedad y el período de vacaciones. Déjala en blanco si no se conoce.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setEditing(null)}>Cancelar</Button>
            <Button type="submit" loading={saving}>Guardar</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
