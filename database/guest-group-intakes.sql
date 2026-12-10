CREATE TABLE IF NOT EXISTS public.guest_group_intakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_key text NOT NULL UNIQUE CHECK (group_key ~ '^[a-f0-9]{64}$'),
  property_slug text NOT NULL,
  rnt integer NOT NULL,
  reservation_code text CHECK (reservation_code ~ '^[A-Z0-9_-]{3,64}$'),
  arrival date NOT NULL,
  departure date NOT NULL CHECK (departure > arrival),
  guest_count smallint NOT NULL,
  guests jsonb NOT NULL CHECK (jsonb_typeof(guests) = 'array' AND jsonb_array_length(guests) = guest_count),
  received_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (property_slug = 'finca-anapoima-22-personas' AND rnt = 94424 AND guest_count BETWEEN 1 AND 24)
    OR (property_slug = 'casa-campestre-anapoima-16-personas' AND rnt = 90602 AND guest_count BETWEEN 1 AND 16)
  )
);
CREATE INDEX IF NOT EXISTS guest_group_intakes_received_idx ON public.guest_group_intakes (received_at DESC);
ALTER TABLE public.guest_group_intakes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_group_intakes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.guest_group_intakes TO service_role;

CREATE TABLE IF NOT EXISTS public.guest_group_intake_limits (
  hour_start timestamptz NOT NULL,
  source_key text NOT NULL CHECK (source_key ~ '^[a-f0-9]{64}$'),
  hits smallint NOT NULL CHECK (hits BETWEEN 1 AND 16),
  PRIMARY KEY (hour_start, source_key)
);
ALTER TABLE public.guest_group_intake_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_group_intake_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.guest_group_intake_limits TO service_role;

CREATE OR REPLACE FUNCTION public.save_guest_group(public_payload jsonb, request_source text)
RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  current_hour timestamptz := date_trunc('hour', now());
BEGIN
  DELETE FROM public.guest_group_intake_limits WHERE hour_start < current_hour - interval '1 day';

  INSERT INTO public.guest_group_intake_limits AS limits (hour_start, source_key, hits)
  VALUES (current_hour, request_source, 1)
  ON CONFLICT (hour_start, source_key)
    DO UPDATE SET hits = limits.hits + 1 WHERE limits.hits < 16;
  IF NOT FOUND THEN
    RETURN 'rate_limited';
  END IF;

  INSERT INTO public.guest_group_intakes
    (group_key, property_slug, rnt, reservation_code, arrival, departure, guest_count, guests)
  VALUES
    (public_payload->>'group_key', public_payload->>'property_slug', (public_payload->>'rnt')::integer,
     public_payload->>'reservation_code', (public_payload->>'arrival')::date, (public_payload->>'departure')::date,
     (public_payload->>'guest_count')::smallint, public_payload->'guests')
  ON CONFLICT (group_key) DO NOTHING;
  IF FOUND THEN
    RETURN 'saved';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.guest_group_intakes
    WHERE group_key = public_payload->>'group_key'
      AND guests = public_payload->'guests'
      AND reservation_code IS NOT DISTINCT FROM (public_payload->>'reservation_code')
  ) THEN
    RETURN 'saved';
  END IF;
  RETURN 'conflict';
END;
$$;
REVOKE ALL ON FUNCTION public.save_guest_group(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_guest_group(jsonb, text) TO service_role;
