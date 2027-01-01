-- The day the family chose, for the agency. A finished change is priced as on that day, so the day is kept and not worked out again.
alter table change add column chosen_on text;
update change set chosen_on = date(chosen_at) where chosen_at is not null;
