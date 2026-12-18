alter table public.settings
  add column if not exists goal_amount numeric not null default 0 check (goal_amount >= 0);
