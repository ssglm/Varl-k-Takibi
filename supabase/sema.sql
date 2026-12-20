-- Varlık takibi veritabanı şeması. Tekrar tekrar çalıştırılabilir.

create table if not exists public.izinli (
  email text primary key
);

create table if not exists public.kayit (
  koleksiyon  text not null,
  id          text not null,
  veri        jsonb not null,
  guncellendi timestamptz not null default now(),
  guncelleyen text,
  primary key (koleksiyon, id)
);

create table if not exists public.ai_log (
  id    bigserial primary key,
  email text,
  islem text,
  at    timestamptz not null default now()
);

-- Yalnızca izinli e-postalar
create or replace function public.izinli_mi() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.izinli
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.kayit_damga() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.guncellendi := now();
  new.guncelleyen := lower(coalesce(auth.jwt() ->> 'email', new.guncelleyen));
  return new;
end;
$$;

drop trigger if exists kayit_damga on public.kayit;
create trigger kayit_damga before insert or update on public.kayit
  for each row execute function public.kayit_damga();

alter table public.izinli enable row level security;
alter table public.ai_log enable row level security;
alter table public.kayit  enable row level security;

drop policy if exists kayit_izinli on public.kayit;
create policy kayit_izinli on public.kayit
  for all to authenticated
  using (public.izinli_mi())
  with check (public.izinli_mi());

revoke all on public.izinli, public.ai_log from anon, authenticated;
revoke all on public.kayit from anon;
grant select, insert, update, delete on public.kayit to authenticated;
revoke execute on function public.izinli_mi() from anon;

-- Canlı senkron
alter table public.kayit replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.kayit;
exception when duplicate_object then null;
end $$;
