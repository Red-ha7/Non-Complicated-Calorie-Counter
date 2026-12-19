-- Security hardening (from the security audit).
--  1. Fewer table privileges for signed-in users (no TRUNCATE / REFERENCES / TRIGGER).
--  2. A shared daily cap for the Edge Functions, so mass-created accounts can't burn the free quotas.
--  3. Per-user row caps, so one account can't fill the free database.

-- ───────── 1. privileges ─────────
revoke truncate, references, trigger on public.profiles, public.snack_logs, public.weight_entries, public.saved_snacks from authenticated;
revoke delete on public.profiles from authenticated;           -- rows go away with the account, never by hand
revoke all on public.daily_totals from authenticated;
grant select on public.daily_totals to authenticated;           -- it is a read-only view
revoke execute on function public.set_updated_at() from public, anon, authenticated;  -- trigger function only

-- ───────── 2. shared (all-users) daily caps ─────────
create table public.global_limits (
  bucket        text not null,
  window_start  timestamptz not null,
  hits          integer not null default 0,
  primary key (bucket, window_start)
);
alter table public.global_limits enable row level security;
revoke all on public.global_limits from anon, authenticated;

create function public.check_global_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.global_limits as g (bucket, window_start, hits)
  values (p_bucket, w, 1)
  on conflict (bucket, window_start) do update set hits = g.hits + 1
  returning g.hits into n;

  if random() < 0.01 then
    delete from public.global_limits where window_start < now() - interval '3 days';
  end if;

  return n <= p_limit;
end;
$$;
revoke execute on function public.check_global_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_global_limit(text, integer, integer) to service_role;

-- ───────── 3. per-user row caps ─────────
create function public.enforce_row_cap()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cap integer := tg_argv[0]::integer;
  n   integer;
begin
  if tg_table_name = 'snack_logs' then
    -- A day's worth of logging, not a lifetime total, so normal users never notice it.
    select count(*) into n from public.snack_logs where user_id = new.user_id and logged_on = new.logged_on;
  elsif tg_table_name = 'saved_snacks' then
    select count(*) into n from public.saved_snacks where user_id = new.user_id;
  else
    select count(*) into n from public.weight_entries where user_id = new.user_id;
  end if;
  if n >= cap then
    raise exception 'Limit reached for % (max %).', tg_table_name, cap using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke execute on function public.enforce_row_cap() from public, anon, authenticated;

create trigger snack_logs_row_cap     before insert on public.snack_logs     for each row execute function public.enforce_row_cap(200);
create trigger saved_snacks_row_cap   before insert on public.saved_snacks   for each row execute function public.enforce_row_cap(500);
create trigger weight_entries_row_cap before insert on public.weight_entries for each row execute function public.enforce_row_cap(3000);
