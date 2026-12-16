# SoundBunker FM desk

This change plugs into the website's existing Supabase admin login and Node API. A DJ's broadcasting password never grants inbox access. Only users with the site's admin profile can read private messages, moderate chat or announce a live set.

## Connect a test deployment

1. Run `db/radio.sql` once in the test Supabase SQL editor. It adds five radio tables with row level security and a service-only function. It leaves the existing login, profiles, orders and bookings alone. Use a separate test environment for push tokens.
2. Keep the existing server variables `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `SUPABASE_PUBLISHABLE_KEY`. Generate two separate random server secrets of at least 32 characters each, for example by running `openssl rand -hex 32` twice. Save them as `RADIO_HMAC_SECRET` and `RADIO_POLL_SECRET` in Vercel. Share only the latter with the station's private polling process. Never put secrets in JS bundles, public configuration, request URLs, screenshots or Git.
3. Set `RADIO_MESSAGING_ENABLED=true` on the server and `messagingEnabled` to true in the listener station config when the desk is staffed. Redeploy. Sign in through the existing client portal as a studio admin and open `/radio-studio.html` on the same origin. The desk checks for messages every 12 seconds while visible.
4. Verify a private request with a disposable contact address stays in Inbox and has no Publish control. A chat post should appear in Review. Approve it, verify another device can see it, then report it there. It should disappear from the public feed and return to Review. Remove the test messages. Test a non-admin account separately and expect access denied.
5. The site test command includes the radio tests. Run `node --experimental-vm-modules --test test/radio*.test.mjs` after installing the website dependencies. The Postgres tests run in memory with PGlite. They do not use a production database.

## Live notifications and housekeeping

Configure Expo's enhanced push security, Apple and Android credentials, and a server-only `EXPO_ACCESS_TOKEN` for the same project as the mobile builds. Set `RADIO_AZURACAST_NOWPLAYING_URL` to the verified HTTPS endpoint, initially planned as `https://radio.soundbunker.pt/api/nowplaying/soundbunker_radio`. The app uses the Android channel `live`.

From the station, send a JSON POST to `https://www.soundbunker.pt/api/radio` once per minute with body `{"action":"poll"}`, content type `application/json` and `Authorization: Bearer <RADIO_POLL_SECRET>`. The server retrieves the verified station feed itself. The first detected live presenter after an offline interval triggers a push. Reconnects within 15 minutes are suppressed. The desk's manual alert checks the same live state and deduplication rules. Polling is needed to observe the end of a set. Use one poller per database. Test on a private stream and opted-in development devices before activating production.

A poll processes up to 400 recipients, 100 per batch. A claim expires after 10 minutes. A queued ticket records Expo acceptance, not delivery. Later polls inspect receipts and remove invalid devices. A network failure after claiming can drop an alert to avoid duplicate sends. Monitor HTTP errors and the returned failed count. Consider a dedicated queue for larger audiences. When disabling pushes, stop subscriptions and clear Expo credentials on the server. Leave maintenance running. If polling is unavailable, schedule `select public.radio_dispatch('maintain', '{}'::jsonb);` hourly with an authorised database role for retention.

## Privacy and moderation

Keep contact information out of public chat. Agree on any on-air use of private submissions with the sender. Review the privacy notice and moderation process before launch. The app supplies an anonymous installation ID. The server stores its keyed digest for local muting and staff blocks. It uses a separate keyed digest of the Vercel client IP for shared limits. The limits are six new submissions per device or 24 per network address in 60 seconds. A device block can be evaded by resetting local data. Use edge rate limiting for sustained abuse.

The desk surfaces up to 200 recent messages and prioritises reports. Removing a message deletes it. Blocking removes all messages associated with that installation. The public feed shows up to 60 approved messages. Chat disappears after 24 hours and private submissions after seven days. The poll physically removes expired messages, rate buckets and 90-day blocks. Opted-in push tokens are removed on unsubscribe or invalid-device feedback. Avoid logging request bodies. Rotating the HMAC key changes future anonymous identities and renders existing blocks ineffective.

## Presenter cues

Apply `db/radio-booth.sql` once. The trusted station process posts JSON to `/api/radio` with the same server-only bearer credential as the poller. Each successful request replaces the complete cue list. Send an empty list when there is no presenter. Keep public titles free of private information and never put the bearer credential in the body or a URL.

```json
{"action":"booth","segments":[{"hosts":["Nova","Kit"],"title":"Studio news","kind":"news","starts":"2027-01-08T10:00:00Z","expires":"2027-01-08T10:00:45Z"}]}
```

Include one or both distinct hosts. Supported kinds are clock, news, weather, comedy, fact, intro, advert and ident. Each title is up to 100 characters. Each cue runs for at most 15 minutes. A request can contain up to 64 cues within 12 KiB. Use UTC timestamps. Only a current cue or null is available at `GET /api/radio?action=booth`, independently of the messaging setting. Start is inclusive and expiry is exclusive. For overlapping segments the latest start takes priority. Shared cache lifetime is capped at two seconds and shortened near the next transition.

## Private week planner and presenter shout-outs

On new installs run radio.sql, radio-editions.sql, radio-booth.sql and finally radio-programming.sql. The last migration replaces the dispatch function. If you rerun radio.sql you must reapply radio-programming.sql afterwards. On servers with pg_cron available, radio-cleanup.sql installs hourly expiry independent of the station. Otherwise use the maintenance call above.

GET /api/radio?action=plan is admin-only. Save with a JSON POST to /api/radio with action plan, the last read revision and a slots object. Keys use zero-based day and slot indexes (Monday midnight is 0-0, Saturday 16:00 is 5-3). A stale writer gets HTTP 409. The operator plan and CSV are private. These are instructions for preparing the media and do not reschedule the public grid or the origin. Do not paste credentials, upload links, or personal contact data into the plan.

Only a private studio shoutout submitted with boolean airConsent true can enter editorial review. The studio operator writes a fresh short script and confirms approval. No numbers, links or contact information. Use action air with its id and text. Only an authenticated station POST with action shoutouts can claim approved copy. Up to one approved script is handed out per clock hour. The original message and contact fields never enter that response. Removing a pending or approved entry cancels it. Removing an already claimed message cannot recall an audio file. See hosts/SHOUTOUTS.md for stopping queued speech in the worker. A claim is not a broadcast receipt.

Apply radio-candidates.sql after radio-programming.sql to support the administrator's private candidate list. Only trusted back-office tooling writes picks. The public website and apps never see paths or titles from this list. Each key uses a day-slot pair. Its ordered value is an array of title, artist, style and path objects. Staff edits update slots only. A future planner refresh should atomically replace picks and scanned_at only after a complete inventory. Retain all operator edits and never infer music clearance from inclusion.
