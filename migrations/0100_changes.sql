-- One ticket that a passenger wants to change.
create table change (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  -- Counts up in each workspace: 1, 2, 3.
  number integer not null,
  family text not null,
  phone text not null default '',
  -- The language the family reads.
  lang text not null default 'en' check (lang in ('en', 'es', 'fr', 'pt', 'tl')),
  route text not null default '',
  ticket_number text not null default '',
  -- Dates, currency, passengers, fares and taxes. Amounts are in the smallest coin.
  ticket text not null,
  agency_fee integer not null default 0,
  -- The pasted fare rules of this ticket, what was read in them, and who confirmed it. They belong to this ticket only.
  rules text not null default '[]',
  -- The new dates asked for, each with the fare and taxes the agent found.
  options text not null default '[]',
  -- What a named person answered when the text left a question open.
  answers text not null default '{}',
  memo text not null default '',
  -- What the family was told, exactly as sent.
  quote text,
  chosen text,
  chosen_at text,
  status text not null default 'open' check (status in ('open', 'quoted', 'chosen', 'reissued', 'memo', 'disputed', 'won', 'paid', 'dropped')),
  -- What happened after: reissue, debit memo, dispute, and how it ended.
  after text not null default '{}'
);
create unique index change_number on change (workspace_id, number);
create index change_status on change (workspace_id, status);

-- The note kept for the airline: the rule words, who confirmed them and the sum. Each save is a new version.
create table note (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  change_id text not null references change(id) on delete cascade,
  change_number integer not null,
  version integer not null,
  option_id text not null,
  -- Everything the PDF says. The PDF is made from this each time it is opened.
  body text not null,
  by_name text not null
);
create unique index note_version on note (change_id, version);
create trigger note_is_final before update on note begin select raise(abort, 'A saved note cannot be changed'); end;
