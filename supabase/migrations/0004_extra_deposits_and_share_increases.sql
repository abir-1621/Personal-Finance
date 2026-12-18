create table if not exists public.share_increases (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete restrict,
  previous_shares integer not null check (previous_shares >= 0),
  added_shares integer not null check (added_shares > 0),
  new_shares integer not null check (new_shares = previous_shares + added_shares),
  per_share_baseline numeric not null check (per_share_baseline >= 0),
  required_amount numeric not null check (required_amount >= 0),
  status text not null default 'AWAITING_DEPOSIT' check (status in ('AWAITING_DEPOSIT', 'COMPLETED', 'CANCELLED')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists share_increases_member_id_idx on public.share_increases(member_id);
create index if not exists share_increases_status_idx on public.share_increases(status);

drop trigger if exists share_increases_touch_updated_at on public.share_increases;
create trigger share_increases_touch_updated_at
before update on public.share_increases
for each row execute function public.touch_updated_at();

alter table public.share_increases enable row level security;

drop policy if exists "share_increases_select_self_or_admin" on public.share_increases;
create policy "share_increases_select_self_or_admin"
on public.share_increases
for select
to authenticated
using (member_id = auth.uid() or public.is_admin());

drop policy if exists "share_increases_admin_insert" on public.share_increases;
create policy "share_increases_admin_insert"
on public.share_increases
for insert
to authenticated
with check (public.is_admin());

drop policy if exists "share_increases_admin_update" on public.share_increases;
create policy "share_increases_admin_update"
on public.share_increases
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "share_increases_admin_delete" on public.share_increases;
create policy "share_increases_admin_delete"
on public.share_increases
for delete
to authenticated
using (public.is_admin());

alter table public.deposits
  add column if not exists deposit_type text not null default 'MONTHLY' check (deposit_type in ('MONTHLY', 'EXTRA')),
  add column if not exists share_increase_id uuid references public.share_increases(id) on delete set null;

create index if not exists deposits_deposit_type_idx on public.deposits(deposit_type);
create index if not exists deposits_share_increase_id_idx on public.deposits(share_increase_id);

drop index if exists public.deposits_member_month_unique_idx;
create unique index if not exists deposits_member_month_unique_idx
on public.deposits (member_id, deposit_month)
where deposit_type = 'MONTHLY';

create unique index if not exists deposits_share_increase_active_unique_idx
on public.deposits (share_increase_id)
where share_increase_id is not null and status in ('PENDING', 'APPROVED');
