-- When the new ticket was first marked as issued. It stays when someone goes a step back, so only an owner can delete the change and its notes.
alter table change add column finished_at text;
update change set finished_at = updated_at where status in ('reissued', 'memo', 'disputed', 'won', 'paid');
create trigger change_finished after update of status on change when new.status in ('reissued', 'memo', 'disputed', 'won', 'paid') and new.finished_at is null
begin update change set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger change_added_finished after insert on change when new.status in ('reissued', 'memo', 'disputed', 'won', 'paid') and new.finished_at is null
begin update change set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
