-- The AI issue finder was replaced by keyword matching in the browser,
-- so the Gemini key lookup for the diagnose function is no longer needed.
drop function if exists public.diagnose_gemini_key();
