-- Marginalia: a personal research library.
--
-- Ownership model: every row belongs to one person. Child tables repeat owner_id and reference their
-- parent through a COMPOSITE foreign key (parent_id, owner_id). A row therefore cannot be attached to
-- someone else's parent even if a policy were written wrong: the database refuses the combination.
--
-- Trust model: the model's output is machine-written. Clients may only insert their own USER messages.
-- Assistant messages, passages and citations are written server-side with the service role, so a
-- "sourced" answer cannot be forged through the API.

-- ───────────────────────── conversations ─────────────────────────
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'Untitled conversation' check (char_length(title) between 1 and 120),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index conversations_recent_idx on public.conversations (owner_id, pinned desc, last_message_at desc, id);

-- ───────────────────────── messages ─────────────────────────
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '' check (char_length(content) <= 60000),
  status text not null default 'complete' check (status in ('streaming', 'complete', 'stopped', 'failed')),
  -- Compare mode: two assistant replies to one prompt, labelled by variant. The person keeps one.
  variant text check (variant in ('concise', 'thorough')),
  reply_to uuid references public.messages (id) on delete cascade,
  kept boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, owner_id) references public.conversations (id, owner_id) on delete cascade,
  unique (id, owner_id)
);
-- owner_id second: matches the composite foreign key, and is an equality in every query (RLS adds it).
create index messages_thread_idx on public.messages (conversation_id, owner_id, created_at, id);
create index messages_owner_idx on public.messages (owner_id);
create index messages_reply_idx on public.messages (reply_to) where reply_to is not null;

-- ───────────────────────── documents ─────────────────────────
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  filename text not null check (char_length(filename) between 1 and 255),
  mime text not null check (mime in ('application/pdf', 'text/plain', 'text/markdown')),
  bytes integer not null check (bytes > 0 and bytes <= 10485760),
  storage_path text not null unique,
  -- The file lives at <owner id>/<document id>/<filename>. Enforced here, so a document row can never
  -- point at another reader's file, whatever the client sends.
  constraint documents_path_matches_owner check (storage_path like owner_id::text || '/' || id::text || '/%'),
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'ready', 'failed')),
  page_count integer check (page_count >= 0),
  error text,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index documents_owner_idx on public.documents (owner_id, created_at desc, id);

-- ───────────────────────── passages (what answers are grounded in) ─────────────────────────
create table public.passages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  owner_id uuid not null,
  ordinal integer not null check (ordinal >= 0),
  page integer check (page >= 1),
  body text not null check (char_length(body) between 1 and 4000),
  -- Full-text search with ranking and highlighted snippets: real retrieval with no paid service.
  tsv tsvector generated always as (to_tsvector('english', body)) stored,
  foreign key (document_id, owner_id) references public.documents (id, owner_id) on delete cascade,
  unique (document_id, ordinal),
  unique (id, owner_id)
);
create index passages_tsv_idx on public.passages using gin (tsv);
create index passages_owner_idx on public.passages (owner_id);
create index passages_document_idx on public.passages (document_id, owner_id);

-- ───────────────────────── citations ─────────────────────────
-- A citation can only join a message and a passage that belong to the SAME person.
create table public.citations (
  message_id uuid not null,
  passage_id uuid not null,
  owner_id uuid not null,
  n integer not null check (n between 1 and 99),
  quote text not null check (char_length(quote) between 1 and 600),
  primary key (message_id, n),
  foreign key (message_id, owner_id) references public.messages (id, owner_id) on delete cascade,
  foreign key (passage_id, owner_id) references public.passages (id, owner_id) on delete cascade
);
create index citations_message_idx on public.citations (message_id, owner_id);
create index citations_passage_idx on public.citations (passage_id, owner_id);
create index citations_owner_idx on public.citations (owner_id);

-- ───────────────────────── keep conversations sorted by recent activity ─────────────────────────
-- Trigger-only SECURITY DEFINER function: people have no column grant on last_message_at, so this is the
-- one place allowed to touch it. It takes no arguments, returns nothing useful, and cannot be called.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set last_message_at = now() where id = new.conversation_id;
  return new;
end;
$$;
revoke execute on function private.touch_conversation() from public, anon, authenticated;

create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function private.touch_conversation();

-- ───────────────────────── row level security ─────────────────────────
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.documents enable row level security;
alter table public.passages enable row level security;
alter table public.citations enable row level security;

create policy "own conversations: read" on public.conversations for select to authenticated using (owner_id = (select auth.uid()));
create policy "own conversations: create" on public.conversations for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "own conversations: edit" on public.conversations for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own conversations: delete" on public.conversations for delete to authenticated using (owner_id = (select auth.uid()));

create policy "own messages: read" on public.messages for select to authenticated using (owner_id = (select auth.uid()));
-- Only the person's own prompts. Assistant messages come from the server.
create policy "own messages: write prompts only" on public.messages for insert to authenticated with check (owner_id = (select auth.uid()) and role = 'user');
create policy "own messages: keep or drop" on public.messages for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own messages: delete" on public.messages for delete to authenticated using (owner_id = (select auth.uid()));

create policy "own documents: read" on public.documents for select to authenticated using (owner_id = (select auth.uid()));
create policy "own documents: register" on public.documents for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "own documents: rename" on public.documents for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own documents: delete" on public.documents for delete to authenticated using (owner_id = (select auth.uid()));

create policy "own passages: read" on public.passages for select to authenticated using (owner_id = (select auth.uid()));
create policy "own citations: read" on public.citations for select to authenticated using (owner_id = (select auth.uid()));

-- ───────────────────────── privileges (which tables and columns are reachable at all) ─────────────────────────
revoke all on public.conversations, public.messages, public.documents, public.passages, public.citations from anon, authenticated;

grant select, delete on public.conversations to authenticated;
grant insert (title) on public.conversations to authenticated;
grant update (title, pinned) on public.conversations to authenticated;

grant select, delete on public.messages to authenticated;
grant insert (conversation_id, content, role, reply_to) on public.messages to authenticated;
grant update (kept) on public.messages to authenticated;  -- content is immutable once written

grant select, delete on public.documents to authenticated;
-- id is insertable because the browser must pick it before uploading: the storage path contains it.
grant insert (id, title, filename, mime, bytes, storage_path) on public.documents to authenticated;
grant update (title) on public.documents to authenticated;  -- status and page_count belong to the ingest job

grant select on public.passages, public.citations to authenticated;

-- ───────────────────────── retrieval ─────────────────────────
-- SECURITY INVOKER: it runs as the caller, so row level security decides which passages are searched.
create function public.search_passages(p_query text, p_documents uuid[] default null, p_limit integer default 8)
returns table (passage_id uuid, document_id uuid, document_title text, page integer, body text, snippet text, rank real)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id,
    p.document_id,
    d.title,
    p.page,
    p.body,
    ts_headline('english', p.body, q, 'StartSel=<<, StopSel=>>, MaxWords=35, MinWords=14, ShortWord=2'),
    ts_rank_cd(p.tsv, q)
  from public.passages p
  join public.documents d on d.id = p.document_id
  cross join websearch_to_tsquery('english', p_query) q
  where p.tsv @@ q
    and (p_documents is null or p.document_id = any (p_documents))
  order by ts_rank_cd(p.tsv, q) desc, p.id
  limit least(greatest(p_limit, 1), 20)
$$;
revoke execute on function public.search_passages(text, uuid[], integer) from public, anon;
grant execute on function public.search_passages(text, uuid[], integer) to authenticated;

-- ───────────────────────── file storage ─────────────────────────
-- Private bucket. Path convention: <owner id>/<document id>/<filename>, and policies key off that first folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['application/pdf', 'text/plain', 'text/markdown'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "own files: read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
