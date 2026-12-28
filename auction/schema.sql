BEGIN;
CREATE TABLE IF NOT EXISTS aa_rooms(
 id uuid primary key, code text unique not null, title text not null,
 host uuid not null, status text not null check(status in ('LOBBY','RUNNING','PAUSED','COMPLETED','CANCELLED')),
 settings jsonb not null, progress jsonb not null, version integer not null default 0,
 due bigint, saved timestamptz not null default now()
);
ALTER TABLE aa_rooms ADD COLUMN IF NOT EXISTS chat jsonb NOT NULL DEFAULT '[]';
CREATE INDEX IF NOT EXISTS aa_running ON aa_rooms(due) WHERE status='RUNNING';
CREATE TABLE IF NOT EXISTS aa_members(
 room uuid references aa_rooms on delete cascade, id uuid not null, secret text not null unique,
 seen bigint not null, ready boolean not null default false, objective text not null,
 primary key(room,id)
);
CREATE TABLE IF NOT EXISTS aa_teams(
 room uuid, id uuid, number int check(number between 1 and 10), name text not null,
 color text not null, purse integer not null check(purse>=0),
 primary key(room,id), unique(room,number),foreign key(room,id) references aa_members on delete cascade
);
CREATE UNIQUE INDEX IF NOT EXISTS aa_names ON aa_teams(room,lower(name));
CREATE TABLE IF NOT EXISTS aa_players(id text primary key, profile jsonb not null);
CREATE TABLE IF NOT EXISTS aa_lots(
 room uuid references aa_rooms on delete cascade, pos int not null, player text references aa_players,
 result text check(result in ('SOLD','UNSOLD')), primary key(room,pos)
);
-- Upgrade legacy rooms in place. Preserve old lot positions and bid foreign keys.
ALTER TABLE aa_lots ADD COLUMN IF NOT EXISTS round_no smallint NOT NULL DEFAULT 1 CHECK(round_no IN (1,2));
CREATE UNIQUE INDEX IF NOT EXISTS aa_round_player ON aa_lots(room,round_no,player);
ALTER TABLE aa_lots DROP CONSTRAINT IF EXISTS aa_lots_room_player_key;
ALTER TABLE aa_members ADD COLUMN IF NOT EXISTS watchlist text[] NOT NULL DEFAULT '{}';
ALTER TABLE aa_members ADD COLUMN IF NOT EXISTS plan jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS aa_bids(
 room uuid, pos int, bidder uuid, amount int not null check(amount>0),
 request uuid not null, at_ms bigint not null, primary key(room,request), unique(room,pos,amount),
 foreign key(room,pos) references aa_lots on delete cascade, foreign key(room,bidder) references aa_teams on delete cascade
);
CREATE TABLE IF NOT EXISTS aa_purchases(
 room uuid,pos int,team uuid not null,amount int not null check(amount>0),
 primary key(room,pos),foreign key(room,pos) references aa_lots on delete cascade,
 foreign key(room,team) references aa_teams on delete cascade
);
CREATE INDEX IF NOT EXISTS aa_squads ON aa_purchases(room,team);
CREATE TABLE IF NOT EXISTS aa_events(
 room uuid references aa_rooms on delete cascade, version int, kind text not null, actor uuid,
 details jsonb not null, recorded timestamptz not null default clock_timestamp(),primary key(room,version)
);
COMMIT;
