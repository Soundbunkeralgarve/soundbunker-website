# SB Connect

SoundBunker desktop beta for writing, producing and recording in a shared remote project room. The SB website hosts authenticated signaling and project access. Live media is sent directly between approved participants using encrypted WebRTC. Dropbox stores shared files, clean takes, notes snapshots and split-sheet PDFs. Supabase stores private room membership, permissions, connection messages and version-specific split approvals.

## Engineering workflow

1. Sign in using a verified SoundBunker client account. Lofty creates a room and supplies single-use invitation codes.
2. The room owner chooses who hosts the DAW. Owner permissions remain with Lofty when the engineer changes.
3. Each performer selects their performance input, uses headphones and enables the performance feed. Talkback and the studio/DAW feed are separate.
4. Lofty assigns incoming channels. Enable “Feed to DAW bridge” for the feeds that should enter the DAW.
5. Each performer clicks Record clean take. A local 24-bit WAV is retained and can upload automatically to Dropbox / Takes. Clean takes are aligned in the final edit; internet guide feeds are not sample-synchronous remote performances.

## DAW compatibility

The standalone writing room, live feeds, video, local WAV recording, shared lyrics and Dropbox exchange can run alongside any DAW on supported Mac/Windows systems. This does not convert native project formats or automatically synchronize two DAW timelines.

| DAW | Incoming live audio | Remote MIDI |
| --- | --- | --- |
| Cubase | Included VST3 Audio Bridge | Native virtual MIDI on Mac; VST3 MIDI Bridge where host routing supports it |
| Logic Pro | Included AUv2 Audio Bridge | Native `SB Connect Remote MIDI` port |
| Other VST3 hosts | Included VST3 Audio Bridge, subject to host QA | Native device or MIDI Bridge where supported |
| Other Audio Unit hosts | Included AUv2 Audio Bridge, subject to host QA | Native MIDI device where supported |
| DAWs without VST3/AU support | Selected standalone audio output via a configured virtual device or interface, or import clean WAVs/stems | Supported physical or virtual MIDI route |

Pro Tools uses AAX. An AAX plugin is not included in this beta; use the standalone route or clean take import. DAW screen sharing is view-only. A remote performance cannot directly operate the DAW's user interface.

## Installing the included DAW bridge

The app resources include `SBConnectBridge.vst3` and, on Mac, `SBConnectAudio.component`. In the first beta, copy it manually into your DAW's user VST3 folder and rescan plugins:

- Mac VST3 (Cubase): `~/Library/Audio/Plug-Ins/VST3/`
- Mac Audio Unit (Logic): `~/Library/Audio/Plug-Ins/Components/`. In Logic, choose **Audio FX → Audio Units → SoundBunker → SB Connect Audio Bridge**, then choose incoming channel 1–8 in the parameter view. MIDI comes from the app’s native virtual MIDI port. To print incoming audio, route the bridge track through a bus into a recording audio track.
- Windows: a VST3 folder scanned by your DAW, normally `C:\Program Files\Common Files\VST3\` (administrator permission may be needed).

The VST3 bundle exposes two plugins:

- **SB Connect Audio Bridge:** Insert on a dedicated DAW audio/input channel. Choose the remote channel in the DAW's generic parameter editor: 1–8 correspond to loopback UDP ports 49170–49177. Use separate instances for singer, guitar and other sources. The plugin replaces its input with the selected remote guide feed. To print it in Cubase, use an input-channel insert or route its output to a recordable audio track. This routing still needs physical Cubase QA.
- **SB Connect MIDI Bridge:** Load as an instrument with a MIDI output, then route its output into the desired instrument/MIDI track where your DAW supports it. Port 49190 carries local MIDI. On Mac, the app can instead create the native `SB Connect Remote MIDI` port; select it as the instrument's MIDI input. Host support and Windows routing need QA.

Only localhost UDP is used by the bridge. It does not expose a listening port to other computers or provide operating-system control.

For shared DAW audio, select a dedicated audio-interface loopback source carrying the DAW without the call return. Whole-system capture is deliberately not automatic because it can create feedback and delayed voice returns.

## Permissions and private data

The app exposes no remote mouse, keyboard, clipboard, shell, arbitrary file read or filesystem browsing function. File uploads require a local file picker; downloads are confined to the selected SB project root. Other collaborators receive only scoped temporary Dropbox download links after server membership and download-permission checks.

MIDI defaults off for invited collaborators. The room owner can enable audio, MIDI, lyric editing, note editing, uploads and downloads independently, remove members, approve engineering handovers and close a room. Remote keyboard or mouse control is not implemented in this beta; safe arbitrary GUI control would require an isolated studio workspace, since native DAW dialogs can reach other projects and files.

Split sheets store independent composition and master percentages. Both totals must equal 100%. A new proposal invalidates current-version approval status while retaining earlier approval records. Exported PDFs clearly show incomplete approvals. This is an account-approval record, not an automatic royalty distribution service.

## Server setup

Apply `SUPABASE_SB_CONNECT.sql` once to the SoundBunker project. It revokes direct anonymous/authenticated table and RPC access; server endpoints verify the account and room membership.

Use the existing SoundBunker Supabase and Dropbox refresh credentials. Optional server environment variables for a TURN relay:

- `SB_CONNECT_TURN_URLS`: comma-separated `turn:` / `turns:` relay URLs.
- `SB_CONNECT_TURN_USERNAME`, `SB_CONNECT_TURN_CREDENTIAL`: provider-issued credentials.

No relay credentials are embedded in the app. Without a relay, direct peer connections work only where the network permits them. Configure a production TURN service before advertising reliable global sessions.

The signaling service uses authenticated polling and an independent `client_id` for each joined app instance. Rejoining on another device invalidates the older device's signaling lease. Screen sharing and approved MIDI are reset on an engineer change. The app drops a session after repeated server-authorization failures.

## Build and verification

`npm ci`, `npm test`, `npm run check`, `npm run smoke`, `npm run dist`.

The Logic AU adapter uses Apple AudioUnitSDK pinned to `bd98b31feff57a15989fcfab4cd86dc63382b1ac`, with its Apache 2.0 license included. Mac CI runs `auval` and checks actual stereo PCM delivery through the Audio Unit.

The bridge uses the MIT-licensed Steinberg VST3 SDK pinned to `3cdf9ca5d1f5b1b21e0a86832aa4abe55607bd96` and runs the Steinberg validator during the build. Its license is included under `resources/`.

The GitHub workflow builds Mac ARM/Intel and Windows installers, includes the matching bridge, checks startup, tests real WebRTC audio/data between independent local peer connections and publishes a clearly labeled unsigned prerelease only after both platforms pass. Physical multi-person WAN, DAW, interface and MIDI QA remains required; no App Store or paid public launch is implied.
