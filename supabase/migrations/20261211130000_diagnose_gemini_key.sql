-- The Gemini key for the diagnose edge function lives in Vault
-- (name 'gemini_api_key'), never in the public site. Only the service
-- role (the edge function) can read it.
create or replace function public.diagnose_gemini_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'gemini_api_key'
  order by created_at desc
  limit 1
$$;

revoke all on function public.diagnose_gemini_key() from public, anon, authenticated;
grant execute on function public.diagnose_gemini_key() to service_role;
