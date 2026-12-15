-- 가정연합 천승대교회 가치관 경매 게임: Supabase SQL Editor 에서 전체 실행
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.auction_games (
  room_code text primary key,
  moderator_password_hash text not null,
  status text not null default 'lobby' check (status in ('lobby','running','finished')),
  starting_balance integer not null default 1000000,
  bid_step integer not null default 10000,
  active_item_id bigint,
  highest_bid integer,
  highest_bidder_id uuid,
  created_at timestamptz not null default now()
);
create table if not exists public.auction_participants (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.auction_games(room_code) on delete cascade,
  display_name text not null,
  token_hash text not null,
  balance integer not null default 1000000,
  joined_at timestamptz not null default now()
);
create table if not exists public.auction_items (
  id bigint generated always as identity primary key,
  room_code text not null references public.auction_games(room_code) on delete cascade,
  item_order integer not null,
  value_id integer not null,
  value_name text not null,
  completed boolean not null default false,
  unique(room_code, item_order),
  unique(room_code, value_id)
);
create table if not exists public.auction_bids (
  id bigint generated always as identity primary key,
  room_code text not null references public.auction_games(room_code) on delete cascade,
  item_id bigint not null references public.auction_items(id) on delete cascade,
  participant_id uuid not null references public.auction_participants(id) on delete cascade,
  amount integer not null check (amount > 0),
  created_at timestamptz not null default now()
);
create table if not exists public.auction_sales (
  id bigint generated always as identity primary key,
  room_code text not null references public.auction_games(room_code) on delete cascade,
  item_id bigint not null references public.auction_items(id) on delete cascade,
  value_id integer not null,
  value_name text not null,
  winner_name text,
  amount integer not null default 0,
  closed_at timestamptz not null default now()
);
create table if not exists public.auction_events (
  id bigint generated always as identity primary key,
  room_code text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.auction_room_members (
  room_code text not null references public.auction_games(room_code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_code, user_id)
);
create table if not exists public.auction_request_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  window_started_at timestamptz not null,
  request_count integer not null default 0,
  primary key (user_id, action)
);

alter table public.auction_games enable row level security;
alter table public.auction_participants enable row level security;
alter table public.auction_items enable row level security;
alter table public.auction_bids enable row level security;
alter table public.auction_sales enable row level security;
alter table public.auction_events enable row level security;
alter table public.auction_room_members enable row level security;
alter table public.auction_request_limits enable row level security;
drop policy if exists "public can receive game updates" on public.auction_events;
drop policy if exists "members can read their room memberships" on public.auction_room_members;
create policy "members can read their room memberships" on public.auction_room_members
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.auction_room_members from anon, authenticated;
grant select on public.auction_room_members to authenticated;
revoke all on public.auction_games, public.auction_participants, public.auction_items, public.auction_bids, public.auction_sales from anon, authenticated;
revoke all on public.auction_events, public.auction_request_limits from anon, authenticated;

drop policy if exists "auction room members can receive private updates" on realtime.messages;
create policy "auction room members can receive private updates" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and left((select realtime.topic()), 13) = 'auction-room-'
    and exists (
      select 1 from public.auction_room_members m
      where m.room_code = substring((select realtime.topic()) from 14)
        and m.user_id = (select auth.uid())
    )
  );

create or replace function public.auction_notify(p_room_code text)
returns void language sql security definer set search_path = '' as $$
  select realtime.send(
    payload => jsonb_build_object('action', 'refresh'),
    event => 'room_update',
    topic => 'auction-room-' || p_room_code,
    private => true
  );
$$;

create or replace function public.auction_allow_request(p_action text, p_max_requests integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid(); v_count integer; v_now timestamptz := clock_timestamp();
begin
  if v_user_id is null or p_action is null or p_max_requests < 1 or p_window_seconds < 1 then return false; end if;
  insert into public.auction_request_limits as limits (user_id, action, window_started_at, request_count)
  values (v_user_id, p_action, v_now, 1)
  on conflict (user_id, action) do update
    set window_started_at = case when limits.window_started_at <= v_now - make_interval(secs => p_window_seconds) then v_now else limits.window_started_at end,
        request_count = case when limits.window_started_at <= v_now - make_interval(secs => p_window_seconds) then 1 else limits.request_count + 1 end
  returning request_count into v_count;
  return v_count <= p_max_requests;
end;
$$;

create or replace function public.auction_create_game(p_moderator_password text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_room text;
begin
  if auth.uid() is null then raise exception '인증 세션이 필요합니다. 페이지를 새로고침해 다시 시도해 주세요.'; end if;
  if not public.auction_allow_request('create_game', 3, 3600) then return null; end if;
  if p_moderator_password is null or length(p_moderator_password) < 8 or length(p_moderator_password) > 32 then return null; end if;
  loop
    v_room := upper(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 12));
    exit when not exists(select 1 from public.auction_games where room_code = v_room);
  end loop;
  insert into public.auction_games(room_code, moderator_password_hash)
  values(v_room, extensions.crypt(p_moderator_password, extensions.gen_salt('bf')));
  insert into public.auction_room_members(room_code, user_id) values (v_room, auth.uid());
  perform public.auction_notify(v_room);
  return v_room;
end;
$$;

drop function if exists public.auction_start_game(text,text,jsonb);
create function public.auction_start_game(p_room_code text, p_moderator_password text, p_selected_items jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_game public.auction_games%rowtype; v_item jsonb; v_order integer := 0;
begin
  if not public.auction_allow_request('moderator', 20, 60) then return false; end if;
  select * into v_game from public.auction_games where room_code = upper(p_room_code) for update;
  if not found or not exists(select 1 from public.auction_room_members m where m.room_code=upper(p_room_code) and m.user_id=auth.uid()) or p_moderator_password is null or extensions.crypt(p_moderator_password, v_game.moderator_password_hash) <> v_game.moderator_password_hash then return false; end if;
  if v_game.status <> 'lobby' then return false; end if;
  if p_selected_items is null or jsonb_typeof(p_selected_items) <> 'array' or jsonb_array_length(p_selected_items) < 1 or jsonb_array_length(p_selected_items) > 42 then return false; end if;
  if (select count(*) from public.auction_participants where room_code = v_game.room_code) < 1 then return false; end if;
  for v_item in select value from jsonb_array_elements(p_selected_items) loop
    v_order := v_order + 1;
    insert into public.auction_items(room_code,item_order,value_id,value_name)
    values(v_game.room_code,v_order,(v_item->>'id')::integer,left(trim(v_item->>'name'),180));
  end loop;
  update public.auction_games set status='running' where room_code=v_game.room_code;
  perform public.auction_notify(v_game.room_code);
  return true;
end;
$$;

create or replace function public.auction_join(p_room_code text, p_display_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_game public.auction_games%rowtype; v_token text; v_id uuid;
begin
  if auth.uid() is null then raise exception '인증 세션이 필요합니다. 페이지를 새로고침해 다시 시도해 주세요.'; end if;
  if not public.auction_allow_request('join_room', 6, 60) then return jsonb_build_object('error', '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'); end if;
  select * into v_game from public.auction_games where room_code=upper(p_room_code) for update;
  if not found or v_game.status <> 'lobby' then return jsonb_build_object('error', '입장 가능한 게임을 찾을 수 없습니다. 방 코드와 진행 상태를 확인해 주세요.'); end if;
  if p_display_name is null or length(trim(p_display_name)) < 1 or length(trim(p_display_name)) > 20 then return jsonb_build_object('error', '별명은 1~20자로 입력해 주세요.'); end if;
  if exists(select 1 from public.auction_participants where room_code=v_game.room_code and lower(display_name)=lower(trim(p_display_name))) then return jsonb_build_object('error', '이미 사용 중인 이름입니다.'); end if;
  v_token := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.auction_participants(room_code,display_name,token_hash,balance)
  values(v_game.room_code,trim(p_display_name),encode(extensions.digest(v_token,'sha256'),'hex'),v_game.starting_balance)
  returning id into v_id;
  insert into public.auction_room_members(room_code, user_id) values (v_game.room_code, auth.uid()) on conflict do nothing;
  perform public.auction_notify(v_game.room_code);
  return jsonb_build_object('participant_id',v_id,'token',v_token,'name',trim(p_display_name));
end;
$$;

drop function if exists public.auction_authorize_display(text);
create function public.auction_authorize_display(p_room_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_room text := upper(p_room_code);
begin
  if auth.uid() is null then return false; end if;
  if not public.auction_allow_request('authorize_room', 60, 3600) then return false; end if;
  if not exists(select 1 from public.auction_games where room_code=v_room) then return false; end if;
  insert into public.auction_room_members(room_code,user_id) values (v_room,auth.uid()) on conflict do nothing;
  return true;
end;
$$;

drop function if exists public.auction_get_state(text);
drop function if exists public.auction_get_state(text,text);
drop function if exists public.auction_get_my_balance(text,text);
create function public.auction_get_state(p_room_code text, p_participant_token text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_game public.auction_games%rowtype; v_active jsonb; v_participant public.auction_participants%rowtype; v_has_participant boolean := false;
begin
  if auth.uid() is null then return jsonb_build_object('error', '인증 세션이 필요합니다. 페이지를 새로고침해 다시 시도해 주세요.'); end if;
  if not public.auction_allow_request('read_state', 240, 60) then return jsonb_build_object('error', '요청이 많습니다. 잠시 후 다시 시도해 주세요.'); end if;
  select * into v_game from public.auction_games where room_code=upper(p_room_code);
  if not found then return jsonb_build_object('error', '게임 방을 찾을 수 없습니다.'); end if;
  if p_participant_token is not null then
    select * into v_participant from public.auction_participants p
    where p.room_code=v_game.room_code and p.token_hash=encode(extensions.digest(p_participant_token,'sha256'),'hex');
    if not found then return jsonb_build_object('error', '참가자 인증을 확인할 수 없습니다. 입장 화면에서 다시 참가해 주세요.'); end if;
    v_has_participant := true;
    insert into public.auction_room_members(room_code,user_id) values (v_game.room_code,auth.uid()) on conflict do nothing;
  end if;
  if not exists(select 1 from public.auction_room_members m where m.room_code=v_game.room_code and m.user_id=auth.uid()) then
    return jsonb_build_object('error', '이 방에 입장할 권한이 없습니다. 입장 링크를 확인해 주세요.');
  end if;
  select jsonb_build_object('id',i.id,'value_id',i.value_id,'name',i.value_name,'highest_bid',v_game.highest_bid,
    'next_bid',case when v_game.highest_bid is null then v_game.bid_step else v_game.highest_bid+v_game.bid_step end)
  into v_active from public.auction_items i
  where i.id=v_game.active_item_id;
  return jsonb_build_object(
    'room_code',v_game.room_code,'status',v_game.status,'starting_balance',v_game.starting_balance,'bid_step',v_game.bid_step,
    'active_item',v_active,
    'my_balance',case when v_has_participant then v_participant.balance else null end,
    'is_highest_bidder',case when v_has_participant then v_participant.id=v_game.highest_bidder_id else null end,
    'participants',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name) order by p.joined_at),'[]'::jsonb) from public.auction_participants p where p.room_code=v_game.room_code),
    'items',(select coalesce(jsonb_agg(jsonb_build_object('id',i.value_id,'name',i.value_name,'completed',i.completed,'active',i.id=v_game.active_item_id,'winner',s.winner_name,'amount',coalesce(s.amount,0)) order by i.item_order),'[]'::jsonb) from public.auction_items i left join public.auction_sales s on s.item_id=i.id where i.room_code=v_game.room_code),
    'recent_bids',(select coalesce(jsonb_agg(jsonb_build_object('amount',b.amount,'created_at',b.created_at) order by b.id desc),'[]'::jsonb) from (select * from public.auction_bids where room_code=v_game.room_code order by id desc limit 20) b),
    'sales',(select coalesce(jsonb_agg(jsonb_build_object('name',s.value_name,'winner',s.winner_name,'amount',s.amount,'closed_at',s.closed_at) order by s.id desc),'[]'::jsonb) from public.auction_sales s where s.room_code=v_game.room_code)
  );
end;
$$;

drop function if exists public.auction_place_bid(text,text,integer);
create function public.auction_place_bid(p_room_code text, p_participant_token text, p_bid_amount integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_game public.auction_games%rowtype; v_person public.auction_participants%rowtype;
begin
  if auth.uid() is null then return jsonb_build_object('error', '인증 세션이 필요합니다. 페이지를 새로고침해 다시 시도해 주세요.'); end if;
  if not public.auction_allow_request('place_bid', 30, 60) then return jsonb_build_object('error', '입찰 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'); end if;
  select * into v_game from public.auction_games where room_code=upper(p_room_code) for update;
  if not found or v_game.status <> 'running' or v_game.active_item_id is null then return jsonb_build_object('error', '현재 입찰 중인 품목이 없습니다.'); end if;
  select * into v_person from public.auction_participants where room_code=v_game.room_code and token_hash=encode(extensions.digest(p_participant_token,'sha256'),'hex');
  if not found then return jsonb_build_object('error', '참가자 인증을 확인할 수 없습니다. 방에 다시 입장해 주세요.'); end if;
  insert into public.auction_room_members(room_code,user_id) values (v_game.room_code,auth.uid()) on conflict do nothing;
  if v_person.id = v_game.highest_bidder_id then return jsonb_build_object('error', '현재 최고 입찰자입니다. 다른 참가자의 입찰을 기다려 주세요.'); end if;
  if p_bid_amount <= coalesce(v_game.highest_bid,0) or p_bid_amount < v_game.bid_step or p_bid_amount % v_game.bid_step <> 0 then return jsonb_build_object('error', '다음 입찰 금액을 확인해 주세요.'); end if;
  if p_bid_amount > v_person.balance then return jsonb_build_object('error', '보유 잔액보다 높은 금액은 입찰할 수 없습니다.'); end if;
  insert into public.auction_bids(room_code,item_id,participant_id,amount) values(v_game.room_code,v_game.active_item_id,v_person.id,p_bid_amount);
  update public.auction_games set highest_bid=p_bid_amount,highest_bidder_id=v_person.id where room_code=v_game.room_code;
  perform public.auction_notify(v_game.room_code);
  return jsonb_build_object('ok', true);
end;
$$;

drop function if exists public.auction_open_next(text,text);
create function public.auction_open_next(p_room_code text, p_moderator_password text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_game public.auction_games%rowtype; v_next public.auction_items%rowtype;
begin
  if not public.auction_allow_request('moderator', 20, 60) then return false; end if;
  select * into v_game from public.auction_games where room_code=upper(p_room_code) for update;
  if not found or not exists(select 1 from public.auction_room_members m where m.room_code=upper(p_room_code) and m.user_id=auth.uid()) or p_moderator_password is null or extensions.crypt(p_moderator_password,v_game.moderator_password_hash) <> v_game.moderator_password_hash then return false; end if;
  if v_game.status <> 'running' or v_game.active_item_id is not null then return false; end if;
  select * into v_next from public.auction_items where room_code=v_game.room_code and not completed order by item_order limit 1;
  if not found then return false; end if;
  update public.auction_games set active_item_id=v_next.id,highest_bid=null,highest_bidder_id=null where room_code=v_game.room_code;
  perform public.auction_notify(v_game.room_code);
  return true;
end;
$$;

drop function if exists public.auction_close_item(text,text);
create function public.auction_close_item(p_room_code text, p_moderator_password text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_game public.auction_games%rowtype; v_item public.auction_items%rowtype; v_person public.auction_participants%rowtype;
begin
  if not public.auction_allow_request('moderator', 20, 60) then return false; end if;
  select * into v_game from public.auction_games where room_code=upper(p_room_code) for update;
  if not found or not exists(select 1 from public.auction_room_members m where m.room_code=upper(p_room_code) and m.user_id=auth.uid()) or p_moderator_password is null or extensions.crypt(p_moderator_password,v_game.moderator_password_hash) <> v_game.moderator_password_hash then return false; end if;
  if v_game.active_item_id is null then return false; end if;
  select * into v_item from public.auction_items where id=v_game.active_item_id for update;
  if v_game.highest_bidder_id is not null then
    select * into v_person from public.auction_participants where id=v_game.highest_bidder_id for update;
    update public.auction_participants set balance=balance-v_game.highest_bid where id=v_person.id;
  end if;
  insert into public.auction_sales(room_code,item_id,value_id,value_name,winner_name,amount)
  values(v_game.room_code,v_item.id,v_item.value_id,v_item.value_name,v_person.display_name,coalesce(v_game.highest_bid,0));
  update public.auction_items set completed=true where id=v_item.id;
  update public.auction_games set active_item_id=null,highest_bid=null,highest_bidder_id=null where room_code=v_game.room_code;
  perform public.auction_notify(v_game.room_code);
  return true;
end;
$$;

drop function if exists public.auction_finish_game(text,text);
create function public.auction_finish_game(p_room_code text, p_moderator_password text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_game public.auction_games%rowtype;
begin
  if not public.auction_allow_request('moderator', 20, 60) then return false; end if;
  select * into v_game from public.auction_games where room_code=upper(p_room_code) for update;
  if not found or not exists(select 1 from public.auction_room_members m where m.room_code=upper(p_room_code) and m.user_id=auth.uid()) or p_moderator_password is null or extensions.crypt(p_moderator_password,v_game.moderator_password_hash) <> v_game.moderator_password_hash then return false; end if;
  if v_game.active_item_id is not null then return false; end if;
  update public.auction_games set status='finished',active_item_id=null,highest_bid=null,highest_bidder_id=null where room_code=v_game.room_code;
  perform public.auction_notify(v_game.room_code);
  return true;
end;
$$;

drop function if exists public.auction_moderator_check(text,text);
create function public.auction_moderator_check(p_room_code text, p_moderator_password text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_hash text;
begin
  if not public.auction_allow_request('moderator_auth', 10, 300) then return false; end if;
  select moderator_password_hash into v_hash from public.auction_games where room_code=upper(p_room_code);
  if v_hash is null or p_moderator_password is null or extensions.crypt(p_moderator_password,v_hash) <> v_hash then return false; end if;
  insert into public.auction_room_members(room_code,user_id) values (upper(p_room_code),auth.uid()) on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.auction_notify(text),public.auction_allow_request(text,integer,integer),public.auction_create_game(text),public.auction_start_game(text,text,jsonb),public.auction_join(text,text),public.auction_authorize_display(text),public.auction_get_state(text,text),public.auction_place_bid(text,text,integer),public.auction_open_next(text,text),public.auction_close_item(text,text),public.auction_finish_game(text,text),public.auction_moderator_check(text,text) from public,anon,authenticated;
grant execute on function public.auction_create_game(text),public.auction_start_game(text,text,jsonb),public.auction_join(text,text),public.auction_authorize_display(text),public.auction_get_state(text,text),public.auction_place_bid(text,text,integer),public.auction_open_next(text,text),public.auction_close_item(text,text),public.auction_finish_game(text,text),public.auction_moderator_check(text,text) to authenticated;

create or replace function public.auction_delete_expired_records()
returns void language plpgsql security definer set search_path = '' as $$
declare v_cutoff timestamptz := clock_timestamp() - interval '7 days';
begin
  delete from public.auction_games where created_at < v_cutoff;
  delete from public.auction_events where created_at < v_cutoff;
  delete from public.auction_request_limits where window_started_at < v_cutoff;
end;
$$;
revoke all on function public.auction_delete_expired_records() from public,anon,authenticated;

select cron.schedule(
  'auction-delete-records-older-than-7-days',
  '0 * * * *',
  'select public.auction_delete_expired_records()'
);
