-- Chạy đoạn SQL này 1 lần trong Supabase -> SQL Editor -> New query -> Run

create table if not exists public.loan_contracts (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  contract_code text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

grant usage on schema public to anon, authenticated;
grant all on table public.loan_contracts to authenticated;

alter table public.loan_contracts enable row level security;

drop policy if exists "Users manage own contracts" on public.loan_contracts;
create policy "Users manage own contracts"
  on public.loan_contracts
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_loan_contracts_user_updated
  on public.loan_contracts (user_id, updated_at desc);
