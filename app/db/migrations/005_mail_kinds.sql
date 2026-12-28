-- What each waiting email is for, so that one kind can never use up the daily share of another.
alter table waivnest.mails add column kind text not null default 'news' check (kind in ('password', 'asked', 'news'));
