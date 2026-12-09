CREATE TABLE IF NOT EXISTS public.guest_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_slug text NOT NULL,
  rnt integer NOT NULL,
  channel text NOT NULL CHECK (channel IN ('alkila', 'airbnb', 'booking', 'directa')),
  reservation_code text NOT NULL CHECK (reservation_code ~ '^[A-Za-z0-9_-]{3,64}$'),
  arrival date NOT NULL,
  departure date NOT NULL CHECK (departure > arrival),
  expected_guests smallint NOT NULL,
  accommodation_cop bigint NOT NULL CHECK (accommodation_cop BETWEEN 0 AND 999999999),
  guests jsonb,
  submitted_at timestamptz,
  simulated_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (property_slug, channel, reservation_code),
  CHECK (
    (property_slug = 'finca-anapoima-22-personas' AND rnt = 94424 AND expected_guests BETWEEN 1 AND 24)
    OR (property_slug = 'casa-campestre-anapoima-16-personas' AND rnt = 90602 AND expected_guests BETWEEN 1 AND 16)
  ),
  CHECK (
    (guests IS NULL AND submitted_at IS NULL)
    OR (guests IS NOT NULL AND submitted_at IS NOT NULL AND jsonb_typeof(guests) = 'array'
        AND jsonb_array_length(guests) = expected_guests)
  ),
  CHECK (simulated_at IS NULL OR submitted_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS guest_registrations_created_at_idx
  ON public.guest_registrations (created_at DESC);
ALTER TABLE public.guest_registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_registrations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.guest_registrations TO service_role;
