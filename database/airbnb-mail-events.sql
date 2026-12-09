CREATE TABLE IF NOT EXISTS public.airbnb_mail_events (
  message_key text PRIMARY KEY CHECK (message_key ~ '^[a-f0-9]{64}$'),
  event_kind text NOT NULL CHECK (event_kind IN ('confirmed','updated','cancelled')),
  status text NOT NULL CHECK (status IN ('parsed','review')),
  received_at timestamptz NOT NULL,
  details jsonb NOT NULL CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.airbnb_mail_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.airbnb_mail_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.airbnb_mail_events TO service_role;
