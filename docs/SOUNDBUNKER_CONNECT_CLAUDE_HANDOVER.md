# SoundBunker Connect — implementation handover

Updated 7 December 2026. Continue the existing implementation; do not rebuild from mock-ups.

## Start here

Repository: https://github.com/Soundbunkeralgarve/soundbunker-website
Working branch: `sb-connect/studio-beta`.
Desktop code: `sb-connect/`. Web/API code remains in the repository root.
The public website is https://www.soundbunker.pt. The tuition page is `/one-to-one`.
The studio beta branch is deliberately not deployed to production until the new database functions are present and the build is reviewed.

## Product commitments

SoundBunker Connect is a branded Mac/Windows remote studio. Either participant may engineer on their own system, but the project owner controls invitations, permissions and engineer handover. Invite links open the desktop app or a guided join page. Dropbox stores shared files within a private per-room folder. Never bundle server credentials.

Core workflow: engineer sends a backing/click bus, performers send independent named microphone/instrument channels, engineer monitors and records separate tracks. Performance transport is uncompressed signed 24-bit / 48 kHz PCM over encrypted WebRTC data channels; talkback uses separate voice streams. Eight performance channels maximum; six members maximum. Cubase/Logic are first targets, VST3/AU are included; AAX is not implemented.

Shared lyrics use Yjs and server persistence; notes, scrolling prompter, composition/master split proposals and version-specific approvals already exist. Participants move between Studio, Writing room and Ideas room. Audio/camera conversations follow the current space; project documents/files remain shared. Studio talkback is isolated during takes by default; hold-to-talk overrides that isolation. Monitor ducking and faders must NEVER affect the recorded raw source or DAW output level.

Safety constraint: selected application windows are view-only. No remote keyboard, mouse, shell, clipboard, private filesystem or desktop browsing. Arbitrary DAW-only GUI control cannot be safely promised without an isolated workspace.

Tuition: €400 includes two 2-hour sessions and a finished mix/master. This website flow was built separately and is already deployed. Do not change its price or break its private portal/calendar/payment logic.

## Verified evidence

- Root suite: 495 tests passed, zero failed, local log `/tmp/sb-connect-root-tests-v2.log` (transient).
- Desktop suite: 14 tests passed, including exact encoded 24-bit sample bytes through WAV writing; independent named files; gap padding; jitter packet reorder/gap timing; unity-level DAW routing under monitor muting; room audiences; lyric convergence; guarded MIDI and private file paths.
- Native Linux VST3 build: 188 Steinberg validator tests passed with all four units. Not evidence of physical Cubase/Logic validation.
- Earlier v0.1 Windows CI produced an NSIS installer and passed an actual WebRTC audio smoke test. Mac build compiled but AU registry discovery failed. That older installer does not validate this new v0.2 PCM/Session implementation.
- New v0.2 CI must be inspected. Never claim Mac/Windows installers ready until both matrix jobs pass. Branch builds upload artifacts but must not publish a release or deploy production.

Run `npm --prefix sb-connect test`, `npm --prefix sb-connect run check`, and root `node --experimental-vm-modules --test --test-concurrency=2 test/sb-connect.test.mjs`.
The workflow `.github/workflows/sb-connect-beta.yml` runs native validator, direct AU bundle audio tests, actual Electron/PCM smoke and installer packaging.

## Architecture and key files

- `app/pcm-codec.mjs`: SBP1, 40-byte header, 512-frame signed 24-bit packets; zero-only blocks use lossless short headers.
- `app/pcm-worklet.js`: capture and bounded receive jitter queue; gaps become silence, not collapsed time.
- `app/rtc.mjs`: authenticated signaling, perfect negotiation, reliable control/lyrics channel, partial-reliable unordered PCM channel. Studio performers send once to engineer, who forwards originals to other Studio participants.
- `app/studio-rack.mjs`: source setup/names, room audiences, talkback isolation/ducking, multitrack controls, cue, DAW guide.
- `app/audio.mjs`: worklets, monitoring, per-source output-device routes. Keep route output at unity and enforce permission separately.
- `lib/multitrack.cjs`, `lib/wav.cjs`: local 24-bit WAV tracks, common device frame clock, gap padding, local manifests. No automatic remote-to-DAW overdub compensation exists.
- `main.cjs`, `preload.cjs`: sandboxed renderer, narrow IPC, authenticated native snapshot, safe plugin installation, approved file picker, invite protocol.
- `bridge/studio_plugins.hpp`, `bridge/sender.hpp`: eight-output VST3 Session instrument and stereo Send effect. Audio callbacks are bounded and nonblocking; UDP work is on a background thread.
- `bridge/au.cpp`: equivalent AU adapters, must compile/test on Mac. `bridge/au_test.cpp` directly loads real bundle and tests selected/eight-bus audio. Actual Logic discovery remains a manual gate.
- Native audio ports: receive localhost49170–49177, cue sender localhost49180, MIDI49190. Do not expose these sockets beyond loopback.
- `api/sb-connect.js`, `api/lib/sb-connect.js`: membership/owner/device leases, sources, invites, signaling, recording state, private Dropbox chunks, immutable split approvals.
- `api/lib/sb-connect-lyrics.js`: Yjs merge + optimistic version retries; browser sends updates, not whole-text replacement.
- `/connect/join` static fragment invitation page and `/api/sb-connect-release` show download links only when the exact beta release has all installers.
- Branding: original white/amber SB mark in `sb-connect/assets/` and `app/assets/`; charcoal/ivory/amber UI. Generated image was supplied, not a production trademark clearance.

## Production services and database checkpoint

Supabase project: `mshjykmopgvvupmymgxb` (SoundBunker Algarve).
Vercel project: `prj_8SUIaZyGt69z5stK2anjnuKCG03i`, team `team_IZTKagl1CVuaWOZhxFz6jX3r`.
Existing server Dropbox integration works; no secrets are in this document.

Base `SUPABASE_SB_CONNECT.sql` is applied in production.
The Studio migration is PARTLY applied: room `lyrics_state`, `recording`, `recording_started_at`, member `voice_channel`, private `sb_connect_sources`, its indexes and table grants are present. The source-create RPC, recording-reset trigger and function grants were not confirmed. The larger migration request expired at its confirmation step. Inspect the database before applying anything; do not rerun the entire non-idempotent migration blindly. Use schema inspection to determine missing objects. All tables need RLS and no anon/authenticated direct grants; service-role only via guarded API.

No TURN relay is provisioned. Existing environment hooks: `SB_CONNECT_TURN_URLS`, `SB_CONNECT_TURN_USERNAME`, `SB_CONNECT_TURN_CREDENTIAL`. Do not claim restrictive-network reliability until configured/tested. No paid software subscription or commercial host entitlement is enabled; room creation currently requires SoundBunker admin.

## Finish in this order

1. Review current branch diff and database partial state. Finish missing RPC/trigger safely, verify service-role-only grants, then run schema/source authorization tests.
2. Get both v0.2 CI matrix jobs passing. Inspect real studio screenshots and PCM smoke result. Fix observed AU/Windows packaging errors; do not weaken actual audio checks. CI AU registry fallback must remain disclosed.
3. Test two actual computers/interfaces in Cubase 14 and Logic: microphone channels, eight DAW outputs, backing/click mix-minus, no feedback, no voice processing, correct channel names, start/stop, handover, reconnect, permission revoke, safe file scope, lyrics concurrency and room isolation.
4. Validate clean local take recovery/upload and compare original/received sample data, clipping, packet gaps and long-session clock drift. Automatic timing alignment of local originals into DAW projects remains unfinished; implement and measure before claiming studio-equivalent overdubs.
5. Provision TURN with an explicitly chosen provider/account; measure bandwidth/cost and test restrictive networks, UK–Portugal and additional distances. Light cannot be made instantaneous: distinguish live communication/monitoring, delayed cue overdubs and latency-sensitive simultaneous jamming.
6. Obtain real signing/notarization credentials before consumer distribution. Current Mac configuration is ad hoc signed; Windows is not publisher-signed. No AAX build/licensing/PACE work is complete.
7. Release only after gates pass, deploy API/join page, test account/invite/download on production, add verified download links to website/client portal. Do not advertise as ready for paid client sessions or commercial sale before that.

## Known review points

- Source restart/rejoin and changed client lease must reset receive jitter state; existing source IDs must not cause old sequence numbers to suppress new audio.
- Stop/close takes cleanly on engineer change, owner permissions revoked, or lost host presence. Never continue routing forbidden audio from stale state.
- Ensure multitrack IPC validates current sources/permissions throughout recording, not only at start.
- Lyrics permanent errors should not retry indefinitely; local backup restoration must be explicit, not silently lose drafts.
- Talkback activity needs stale-speech expiry. No permanent monitor duck after a peer disconnects or changes rooms.
- Validate real audio transport, not a mocked status label. The smoke account/API fixture is synthetic; it does not prove real login, membership or Dropbox success.
- Mac Send AU still needs an end-to-end live audio test. Native plugin bridge works at host sample rates, but the transmitted session target is 48 kHz; reject/report cue-rate mismatches clearly.
- Source ADC/OS determines capture quality. A 24-bit WAV cannot add detail to a lower-resolution input. No blanket 96/192 kHz or zero-latency promises.

See `docs/SOUNDBUNKER_CONNECT_PRODUCT_REVIEW.md`, `sb-connect/README.md` and `sb-connect/RELEASE-NOTES.md` for design choices and competitor/source references.
