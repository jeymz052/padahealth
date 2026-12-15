-- ============================================================================
-- In-house Messenger: Conversations, Messages, Read Receipts, Presence & Files
-- ============================================================================

-- 1. Online/Offline last_seen_at on profiles
alter table public.profiles
  add column if not exists last_seen_at timestamptz;

create index if not exists idx_profiles_last_seen_at
  on public.profiles(last_seen_at desc);

-- 2. Conversations table
--    - patient_support: 1 unified clinic thread per patient; visible to the
--      patient, all secretaries, and all super admins (including has_admin_access).
--    - staff_direct: 1-on-1 thread between two staff members (secretary / super_admin).
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('patient_support', 'staff_direct')),
  patient_id uuid references public.profiles(id) on delete cascade,
  staff_user_a uuid references public.profiles(id) on delete cascade,
  staff_user_b uuid references public.profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  last_message_preview text,
  last_sender_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_chat_conv_shape check (
    (
      type = 'patient_support'
      and patient_id is not null
      and staff_user_a is null
      and staff_user_b is null
    )
    or
    (
      type = 'staff_direct'
      and patient_id is null
      and staff_user_a is not null
      and staff_user_b is not null
      and staff_user_a < staff_user_b
    )
  )
);

create unique index if not exists idx_chat_conv_patient_support
  on public.chat_conversations(patient_id)
  where type = 'patient_support';

create unique index if not exists idx_chat_conv_staff_direct
  on public.chat_conversations(staff_user_a, staff_user_b)
  where type = 'staff_direct';

create index if not exists idx_chat_conv_last_message_at
  on public.chat_conversations(last_message_at desc);

drop trigger if exists trg_chat_conversations_updated_at on public.chat_conversations;
create trigger trg_chat_conversations_updated_at
  before update on public.chat_conversations
  for each row execute function public.set_updated_at();

-- 3. Messages table
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text,
  attachment_url text,
  attachment_name text,
  attachment_type text,
  attachment_size bigint,
  created_at timestamptz not null default now(),
  constraint chk_chat_message_not_empty check (
    coalesce(nullif(btrim(body), ''), nullif(btrim(attachment_url), '')) is not null
  )
);

create index if not exists idx_chat_messages_conv_created
  on public.chat_messages(conversation_id, created_at asc);

create index if not exists idx_chat_messages_sender
  on public.chat_messages(sender_id);

-- 4. Per-user read receipts
create table if not exists public.chat_read_receipts (
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create index if not exists idx_chat_read_receipts_user
  on public.chat_read_receipts(user_id);

-- 5. Trigger to keep conversation metadata & sender read receipt in sync
create or replace function public.on_chat_message_inserted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  preview text;
begin
  if new.body is not null and btrim(new.body) <> '' then
    preview := left(btrim(new.body), 160);
  elsif new.attachment_type like 'image/%' then
    preview := 'Sent a photo';
  elsif new.attachment_name is not null and btrim(new.attachment_name) <> '' then
    preview := 'Sent a file: ' || left(btrim(new.attachment_name), 120);
  else
    preview := 'Sent an attachment';
  end if;

  update public.chat_conversations
  set
    last_message_at = new.created_at,
    last_message_preview = preview,
    last_sender_id = new.sender_id,
    updated_at = now()
  where id = new.conversation_id;

  insert into public.chat_read_receipts (conversation_id, user_id, last_read_at)
  values (new.conversation_id, new.sender_id, new.created_at)
  on conflict (conversation_id, user_id)
  do update set last_read_at = greatest(chat_read_receipts.last_read_at, excluded.last_read_at);

  return new;
end;
$$;

drop trigger if exists trg_on_chat_message_inserted on public.chat_messages;
create trigger trg_on_chat_message_inserted
  after insert on public.chat_messages
  for each row execute function public.on_chat_message_inserted();

-- 6. Access helper function
create or replace function public.can_access_chat_conversation(conv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.chat_conversations c
    where c.id = conv_id
      and (
        (
          c.type = 'patient_support'
          and (
            c.patient_id = auth.uid()
            or public.is_staff()
          )
        )
        or
        (
          c.type = 'staff_direct'
          and public.is_staff()
          and (c.staff_user_a = auth.uid() or c.staff_user_b = auth.uid())
        )
      )
  );
$$;

-- 7. Row Level Security
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_read_receipts enable row level security;

drop policy if exists "Users view accessible chat conversations" on public.chat_conversations;
create policy "Users view accessible chat conversations"
  on public.chat_conversations for select
  using (public.can_access_chat_conversation(id));

drop policy if exists "Users create accessible chat conversations" on public.chat_conversations;
create policy "Users create accessible chat conversations"
  on public.chat_conversations for insert
  with check (
    (
      type = 'patient_support'
      and (patient_id = auth.uid() or public.is_staff())
    )
    or
    (
      type = 'staff_direct'
      and public.is_staff()
      and (staff_user_a = auth.uid() or staff_user_b = auth.uid())
    )
  );

drop policy if exists "Users update accessible chat conversations" on public.chat_conversations;
create policy "Users update accessible chat conversations"
  on public.chat_conversations for update
  using (public.can_access_chat_conversation(id));

drop policy if exists "Users view accessible chat messages" on public.chat_messages;
create policy "Users view accessible chat messages"
  on public.chat_messages for select
  using (public.can_access_chat_conversation(conversation_id));

drop policy if exists "Users send accessible chat messages" on public.chat_messages;
create policy "Users send accessible chat messages"
  on public.chat_messages for insert
  with check (
    sender_id = auth.uid()
    and public.can_access_chat_conversation(conversation_id)
  );

drop policy if exists "Users view accessible chat read receipts" on public.chat_read_receipts;
create policy "Users view accessible chat read receipts"
  on public.chat_read_receipts for select
  using (public.can_access_chat_conversation(conversation_id));

drop policy if exists "Users manage own read receipts" on public.chat_read_receipts;
create policy "Users manage own read receipts"
  on public.chat_read_receipts for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and public.can_access_chat_conversation(conversation_id)
  );

-- 8. Storage bucket for Messenger file & photo uploads
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-attachments', 'chat-attachments', false, 15728640)
on conflict (id) do update set file_size_limit = 15728640;

drop policy if exists "Chat participants can view attachments" on storage.objects;
create policy "Chat participants can view attachments"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'chat-attachments'
    and split_part(name, '/', 1) ~ '^[0-9a-fA-F-]{36}$'
    and public.can_access_chat_conversation(split_part(name, '/', 1)::uuid)
  );

drop policy if exists "Chat participants can upload attachments" on storage.objects;
create policy "Chat participants can upload attachments"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chat-attachments'
    and split_part(name, '/', 1) ~ '^[0-9a-fA-F-]{36}$'
    and public.can_access_chat_conversation(split_part(name, '/', 1)::uuid)
  );

-- 9. Enable Realtime for Messenger tables
do $$
begin
  alter publication supabase_realtime add table public.chat_conversations;
exception when duplicate_object then null;
when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null;
when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.chat_read_receipts;
exception when duplicate_object then null;
when undefined_object then null;
end $$;

-- 10. Grant table permissions to authenticated role
grant select, insert, update on public.chat_conversations to authenticated;
grant select, insert on public.chat_messages to authenticated;
grant select, insert, update, delete on public.chat_read_receipts to authenticated;
