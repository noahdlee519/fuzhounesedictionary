-- ============================================================================
--  origin_answers.sql — "I don't speak Fuzhounese" and "Not sure" (Noah, 24 Nov 2026)
--
--  Run once in Supabase → SQL Editor, after security_fixes_2.sql. Safe to run
--  more than once. Until it has run, choosing either answer in the "Where is
--  your Fuzhounese from?" prompt fails with "That could not be saved".
--
--  The prompt now offers two answers that are not places:
--    no_fuzhounese  — I don't speak Fuzhounese
--    not_sure       — Not sure
--  A profile may hold either one. Only profiles: a word's own origin and a
--  named speaker's origin stay places (is_origin_area, unchanged), so
--  nothing in the dictionary is labelled "Not sure" as if it were a district.
--
--  This is check_profile_fields() from security_fixes_2.sql with one change:
--  the origin test also accepts is_origin_answer(). Everything else, the
--  profile-picture rule included, is as it was.
-- ============================================================================

create or replace function public.is_origin_answer(p text)
returns boolean
language sql immutable
as $$
  select p in ('no_fuzhounese', 'not_sure')
$$;

create or replace function public.check_profile_fields()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- The service role (sign-up trigger, imports, account deletion) passes.
  if auth.uid() is null then
    return new;
  end if;

  new.display_name    := left(new.display_name, 80);
  new.origin_locality := left(new.origin_locality, 120);

  if new.origin_area is not null
     and not public.is_origin_area(new.origin_area)
     and not public.is_origin_answer(new.origin_area) then
    raise exception 'That is not one of the places on the list.'
      using errcode = 'check_violation';
  end if;

  -- Not a place, so no village to keep.
  if public.is_origin_answer(new.origin_area) then
    new.origin_locality := null;
  end if;

  if new.avatar_url is not null
     and (tg_op = 'INSERT' or new.avatar_url is distinct from old.avatar_url) then
    if not (
         -- a picture in this project's avatars bucket, in the person's folder
         new.avatar_url ~ ('^https://(evusqeaahuhcgywechvi\.supabase\.co|[a-z0-9.-]+\.fuzhounese\.org)/storage/v1/object/public/avatars/'
                           || new.id::text || '/[^/?#]+$')
         -- or the picture Google gave this person at sign-in. The identity
         -- record is written by Supabase Auth; user metadata (which the old
         -- check read) can be rewritten by the user.
      or (new.avatar_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/'
          and exists (
            select 1 from auth.identities i
             where i.user_id = new.id
               and i.provider = 'google'
               and new.avatar_url in (i.identity_data->>'avatar_url', i.identity_data->>'picture')
          ))
    ) then
      raise exception 'That picture is not from this site''s own storage.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

-- Check: both answers pass, a made-up code does not.
select public.is_origin_answer('no_fuzhounese') as no_fuzhounese_ok,
       public.is_origin_answer('not_sure')      as not_sure_ok,
       public.is_origin_area('not_sure')        as not_a_place;
