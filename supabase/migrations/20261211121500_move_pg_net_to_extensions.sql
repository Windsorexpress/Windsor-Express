-- pg_net was created in public (advisor 0014). It can't be relocated, so
-- recreate it in the extensions schema. Its functions stay in schema "net",
-- which notify_lead() calls by name, so the trigger keeps working.
drop extension if exists pg_net;
create extension pg_net with schema extensions;
