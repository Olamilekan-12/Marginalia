-- Structured reports: a snapshot of a conversation's kept answers, with their sources, as one document.
-- A snapshot on purpose. The words and quotes are copied in, so a report still reads the same after
-- the conversation or a document it drew on has been deleted.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid,
  title text not null check (char_length(title) between 1 and 160),
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) <= 1048576),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  -- Structural ownership: a report can only point at the same person's conversation. When that
  -- conversation is deleted only the link is cleared (the owner column must stay), and the report lives on.
  foreign key (conversation_id, owner_id) references public.conversations (id, owner_id) on delete set null (conversation_id)
);
create index reports_owner_idx on public.reports (owner_id, created_at desc, id);

alter table public.reports enable row level security;
create policy "own reports: read" on public.reports for select to authenticated using (owner_id = (select auth.uid()));
create policy "own reports: create" on public.reports for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "own reports: rename" on public.reports for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own reports: delete" on public.reports for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.reports from anon, authenticated;
grant select, delete on public.reports to authenticated;
grant insert (conversation_id, title, body) on public.reports to authenticated;
grant update (title) on public.reports to authenticated;  -- the content is a snapshot and does not change
