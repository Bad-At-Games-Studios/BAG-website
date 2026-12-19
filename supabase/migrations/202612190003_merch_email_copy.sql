-- Only new outbox rows use the updated copy so retries preserve their payloads.
alter table public.merch_outbox alter column template_version set default 2;
