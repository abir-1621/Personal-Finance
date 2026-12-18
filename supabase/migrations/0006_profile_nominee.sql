alter table public.profiles
  add column if not exists phone text,
  add column if not exists address text,
  add column if not exists nominee_name text,
  add column if not exists nominee_phone text,
  add column if not exists nominee_nid text,
  add column if not exists nominee_relation text;

create table if not exists public.profile_update_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  phone text not null,
  address text not null,
  nominee_name text not null,
  nominee_phone text not null,
  nominee_nid text not null,
  nominee_relation text,
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profile_update_requests_member_id_idx on public.profile_update_requests(member_id);
create index if not exists profile_update_requests_status_idx on public.profile_update_requests(status);

create unique index if not exists profile_update_requests_one_pending_idx
on public.profile_update_requests (member_id)
where status = 'PENDING';

drop trigger if exists profile_update_requests_touch_updated_at on public.profile_update_requests;
create trigger profile_update_requests_touch_updated_at
before update on public.profile_update_requests
for each row execute function public.touch_updated_at();

alter table public.profile_update_requests enable row level security;

drop policy if exists "profile_update_requests_select_self_or_admin" on public.profile_update_requests;
create policy "profile_update_requests_select_self_or_admin"
on public.profile_update_requests
for select
to authenticated
using (member_id = auth.uid() or public.is_admin());

drop policy if exists "profile_update_requests_insert_self" on public.profile_update_requests;
create policy "profile_update_requests_insert_self"
on public.profile_update_requests
for insert
to authenticated
with check (member_id = auth.uid() and status = 'PENDING');

drop policy if exists "profile_update_requests_update_self_pending_or_admin" on public.profile_update_requests;
create policy "profile_update_requests_update_self_pending_or_admin"
on public.profile_update_requests
for update
to authenticated
using ((member_id = auth.uid() and status = 'PENDING') or public.is_admin())
with check ((member_id = auth.uid() and status = 'PENDING') or public.is_admin());
