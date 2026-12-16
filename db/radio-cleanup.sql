-- Optional where pg_cron is installed. Keeps retention working with no broadcast worker.
select cron.schedule('soundbunker-fm-retention','17 * * * *',
  $$select public.radio_dispatch('maintain', '{}'::jsonb);$$);
