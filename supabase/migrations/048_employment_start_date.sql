ALTER TABLE public.users_profile
  ADD COLUMN IF NOT EXISTS fecha_ingreso date
    CHECK (fecha_ingreso BETWEEN DATE '0001-01-01' AND (now() AT TIME ZONE 'America/Guayaquil')::date);

COMMENT ON COLUMN public.users_profile.fecha_ingreso IS
  'Fecha real de ingreso laboral; NULL cuando no se ha registrado.';
