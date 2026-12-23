ALTER TABLE public.profiles ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN phone DROP DEFAULT;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_phone_key;
UPDATE public.profiles SET phone = NULL WHERE btrim(phone) = '';
CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_nonempty_idx
  ON public.profiles(phone) WHERE phone IS NOT NULL AND phone <> '';

ALTER TABLE public.farmers ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE public.farmers ALTER COLUMN phone DROP DEFAULT;
ALTER TABLE public.farmers DROP CONSTRAINT IF EXISTS farmers_phone_key;
UPDATE public.farmers SET phone = NULL WHERE btrim(phone) = '';
CREATE UNIQUE INDEX IF NOT EXISTS farmers_phone_nonempty_idx
  ON public.farmers(phone) WHERE phone IS NOT NULL AND phone <> '';
