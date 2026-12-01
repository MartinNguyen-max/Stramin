-- The app moved to its own domain (2026-12-01). stramin.vercel.app now redirects there, and a
-- redirect to another host drops the Authorization header, so the hourly job got 401.
-- Scheduling a job with the same name replaces it.
SELECT cron.schedule(
  'stramin-strava-sync',
  '7 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://stramin.mmaxlab.com/api/jobs/run',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);
