-- Private, server-provisioned demo journals. The browser has no direct table privileges.
create table public.maktabi_sh500_journals (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  revision integer not null default 0 check (revision between 0 and 1000),
  entries jsonb not null default '[]'::jsonb,
  constraint sh500_revision_matches check (
    jsonb_typeof(entries) = 'array' and jsonb_array_length(entries) = revision
  )
);
alter table public.maktabi_sh500_journals enable row level security;
revoke all on public.maktabi_sh500_journals from public, anon, authenticated, service_role;
grant select on public.maktabi_sh500_journals to service_role;
grant update (entries,revision) on public.maktabi_sh500_journals to service_role;
