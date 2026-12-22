begin;
create table public.vehicles(id uuid primary key, specs jsonb not null);
alter table public.vehicles enable row level security;
revoke all on public.vehicles from anon,authenticated,public;
grant select on public.vehicles to anon,authenticated;
create policy catalog on public.vehicles for select using(true);

create table public.budgets(owner uuid primary key references auth.users on delete cascade,body jsonb not null check(jsonb_typeof(body->'trips')='array'),revision int not null check(revision>0));
create table public.trips(owner uuid references public.budgets on delete cascade,id uuid, details jsonb not null,primary key(owner,id));
create table public.expense_categories(owner uuid,trip uuid,id uuid default gen_random_uuid(),name text not null,primary key(owner,id),unique(owner,trip,name),foreign key(owner,trip) references public.trips on delete cascade);
create table public.fuel_calculations(owner uuid,id uuid,settings jsonb not null, primary key(owner,id), foreign key(owner,id) references public.trips on delete cascade);
create table public.planned_expenses(owner uuid,trip uuid not null,id uuid,category text not null,amount bigint not null check(amount>0),details jsonb not null,primary key(owner,id),unique(owner,trip,category,id),foreign key(owner,trip,category) references public.expense_categories(owner,trip,name) on delete cascade);
create table public.expenses(owner uuid,trip uuid not null,id uuid,category text not null,amount bigint not null check(amount>0),plan uuid,details jsonb not null,primary key(owner,id),unique(owner,plan),foreign key(owner,trip,category) references public.expense_categories(owner,trip,name) on delete cascade,foreign key(owner,trip,category,plan) references public.planned_expenses(owner,trip,category,id) on delete cascade);
create index expense_trip on public.expenses(owner,trip,category);
create function public.stamp() returns trigger language plpgsql set search_path='' as $$begin new.updated_at=now();return new;end$$;
do $$declare t text;begin
foreach t in array array['vehicles','budgets','trips','expense_categories','fuel_calculations','planned_expenses','expenses'] loop
execute format('alter table public.%I add created_at timestamptz not null default now(),add updated_at timestamptz not null default now()',t);
execute format('create trigger stamp before update on public.%I for each row execute function public.stamp()',t);
if t<>'vehicles' then
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from anon,authenticated,public',t);
execute format('grant select on public.%I to authenticated',t);
execute format('create policy own on public.%I for all to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()))',t);
end if;
end loop;end$$;
-- A única escrita autorizada substitui um conjunto completo dentro da transação.
create function public.save_budget(payload jsonb,expected integer,account uuid) returns integer language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); t jsonb; k uuid;
begin
if u is null or account is distinct from u or expected is null or jsonb_typeof(payload->'trips') is distinct from 'array' or pg_column_size(payload)>8000000 then raise exception 'invalid'; end if;
if expected=0 then insert into public.budgets(owner,body,revision) values(u,payload,1);
else update public.budgets set body=payload,revision=revision+1 where owner=u and revision=expected;
if not found then raise exception 'conflict';end if; end if;
delete from public.trips where owner=u;
for t in select * from jsonb_array_elements(payload->'trips') loop
k:=(t->>'id')::uuid;
insert into public.trips(owner,id,details) values(u,k,t-array['cats','plans','expenses','fuel']);
insert into public.fuel_calculations(owner,id,settings) values(u,k,t->'fuel');
insert into public.expense_categories(owner,trip,name) select u,k,x from jsonb_array_elements_text(t->'cats') x;
insert into public.planned_expenses(owner,trip,id,category,amount,details) select u,k,(x->>'id')::uuid,x->>'cat',(x->>'value')::bigint,x from jsonb_array_elements(t->'plans') x;
insert into public.expenses(owner,trip,id,category,amount,plan,details) select u,k,(x->>'id')::uuid,x->>'cat',(x->>'value')::bigint,nullif(x->>'plan','')::uuid,x from jsonb_array_elements(t->'expenses') x;
end loop;return expected+1;end$$;
revoke all on function public.save_budget(jsonb,int,uuid) from public,anon;
grant execute on function public.save_budget(jsonb,int,uuid) to authenticated;
commit;
