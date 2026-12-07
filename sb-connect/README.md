# SoundBunker Connect — studio beta

A remote creative room for one engineer and up to five collaborators. It runs alongside a DAW on Mac or Windows. This is a testing build, not a finished commercial release.

## Join without routing jargon

The host creates a project, presses Invite, and copies a private join link. The guest opens the link, installs the app if needed, signs into a verified SoundBunker account and joins. Each link is single-use and lasts seven days. The desktop app accepts either a link or a code; its `sbconnect://join/…` protocol opens the invitation directly.

People can move freely between Studio, Writing room and Ideas room within the invited project. Conversations and camera tracks are sent only to the current space. Lyrics and Dropbox files remain shared across the project. Joining a room never grants mouse, keyboard, clipboard, shell or personal-file access.

The private beta currently lets SoundBunker administrators create rooms. Public host registration, paid host entitlements and subscription checkout are not enabled.

## The actual audio path

Performance and backing audio use **uncompressed 24-bit / 48 kHz PCM over encrypted WebRTC data channels**. They do not pass through the voice Opus codec. Talkback uses a separate voice stream. Microphone performance capture requests echo cancellation, automatic gain control and noise suppression off. The physical interface and OS settings determine the original capture quality; storing a 24-bit file cannot create detail from a lower-resolution source.

Each named source has its own meter, monitor level and record-arm control. Monitor levels and speech ducking do not alter the PCM sent to the DAW or the recorded waveform. Clipping and packet gaps are shown. Lossless silence packets reduce idle bandwidth without changing samples. A mono PCM source needs about 1.15 Mbps before protocol overhead; stereo needs about 2.30 Mbps. The engineer needs more upstream bandwidth when forwarding sources and video to several people.

Studio performers send their source once to the engineer. The engineer forwards it to other Studio participants without returning a performer’s own signal. Writing/Ideas performance audio stays in its own space. The backing-and-click cue is separate and can be heard while people work in other spaces.

## Record like a studio

1. Choose a headphone output and name each mic/instrument input. Choose mono input 1, mono input 2 or stereo inputs 1–2. The browser-facing interface driver must expose that device; this beta does not include an ASIO or virtual-audio driver.
2. In the engineer’s DAW, load **SoundBunker Connect Session** and expose its eight stereo outputs. Route them to separate recording audio tracks. The channel numbers match the app’s inputs; use the app’s names when labeling DAW tracks.
3. Put **SoundBunker Connect Send** on a dedicated backing-and-click bus. Keep incoming remote return tracks out of that bus so performers do not hear their own delayed signal. The DAW project must be 48 kHz for this PCM session.
4. Press Send backing + click in the app, play a short section, and check that performers hear the song and click. Performers monitor their own voice/instrument through their interface’s direct monitor.
5. The engineer records incoming tracks in the DAW. The app’s Record armed button also captures separate named 24-bit WAV tracks on one monitoring clock and saves a take manifest. Talkback is not included in these recording sources.
6. Performers who enable clean local backups get their own local originals during Studio takes. Takes can upload to Dropbox. If a network gap occurs, keep the local original for the final edit.

**Timing limit:** streaming and recording are live, but internet delay remains. The engineer’s monitored live feed arrives later than the backing timeline. This beta does not promise automatic sample-accurate remote overdub compensation. Calibration and physical DAW timing QA are required; align local originals against the backing reference before the final edit. It is not zero-delay cross-country band jamming.

## Cubase, Logic and other DAWs

- Cubase and other VST3 hosts: `SBConnectBridge.vst3` contains Session (eight outputs), Send (cue tap), the older single-channel Audio Bridge, and MIDI Bridge. Use Session or single-channel receivers, not both on the same numbered ports.
- Logic: `SBConnectAudio.component` contains the AUv2 Session, Send and single-channel Audio Bridge. Use the app’s native `SB Connect Remote MIDI` port for instruments. Physical Logic discovery and recording QA remain outstanding.
- Other Audio Unit hosts: use the AU bridge where the host supports the required multi-output routing.
- DAWs without VST3/AU support: choose an individual standalone output per source and use an already configured virtual device or interface, or import clean WAV/stem files. No AAX plugin or system audio driver is included. Native project files are not converted between DAWs.

DAW connection → Install DAW bridges copies only the bundled SB bridge files into the current user’s plugin folders. Rescan plugins in the DAW. Mac: `~/Library/Audio/Plug-Ins/VST3/` and `~/Library/Audio/Plug-Ins/Components/`. Windows: `%LOCALAPPDATA%/Programs/Common/VST3/`; add this folder in hosts that do not scan it automatically. App → DAW bridge uses localhost UDP only: incoming audio 49170–49177, backing cue 49180, MIDI 49190.

## Talk and write while the music develops

Talkback is latched on/off. Mute during takes is on by default for Studio talk; the engineer can hold the talk button to give direction. Writing-room conversations can continue during a Studio take. Optional music ducking changes monitoring only. Use headphones to prevent acoustic feedback.

Lyrics use Yjs updates and merge concurrent edits. Changes appear live over the session connection and persist through the private server endpoint. A local text backup is retained. Notes, Dropbox folders and versioned composition/master split proposals stay with the project. Each split version needs its own contributor approvals; PDF records do not trigger royalty payments.

## Connection setup

Apply `SUPABASE_SB_CONNECT.sql`, then `SUPABASE_SB_CONNECT_STUDIO.sql`. Private endpoints verify account identity, membership and permissions. Existing SoundBunker Supabase/Dropbox server credentials are used.

A production TURN relay must be configured before reliable global sessions are advertised. Environment variables: `SB_CONNECT_TURN_URLS`, `SB_CONNECT_TURN_USERNAME`, `SB_CONNECT_TURN_CREDENTIAL`. No relay has been provisioned in this build. Direct connections work only where the network permits them.

## Build and checks

Desktop: `npm ci`, `npm test`, `npm run check`, `npm run smoke`, `npm run dist`.

Native: `cmake -S bridge -B bridge/build`, build, then `ctest`. Steinberg VST3 SDK is pinned to `3cdf9ca5d1f5b1b21e0a86832aa4abe55607bd96` (MIT); Apple AudioUnitSDK to `bd98b31feff57a15989fcfab4cd86dc63382b1ac` (Apache 2.0). Their license texts and the Yjs MIT license are bundled.

Tests cover exact 24-bit PCM-to-WAV samples, independent named track files, timing gaps, concurrent lyric edits, room source permissions, routing audiences and real WebRTC PCM delivery. Steinberg’s validator runs during native builds. The Mac test loads the real AU bundle and verifies its audio output; system Audio Unit registry discovery can be unavailable on CI, so actual Logic scanning still needs a hardware test.

Before selling: physical Mac/Windows interface, MIDI and DAW tests; WAN reliability and timing calibration; signed/notarized installers and updates; production relay with usage monitoring; host entitlement/billing and tenant-specific Dropbox consent; support and recovery tests. Do not advertise paid public availability from the beta build.
