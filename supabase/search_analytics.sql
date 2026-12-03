
CREATE TABLE IF NOT EXISTS public.search_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  query text NOT NULL,
  result_count int NOT NULL DEFAULT 0,
  used_fuzzy boolean NOT NULL DEFAULT false,
  latency_ms int,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent ordinary users from reading search logs.
ALTER TABLE public.search_events
ENABLE ROW LEVEL SECURITY;

-- Only trusted server-side code can access the table.
REVOKE ALL ON public.search_events FROM anon, authenticated;
GRANT ALL ON public.search_events TO service_role;
