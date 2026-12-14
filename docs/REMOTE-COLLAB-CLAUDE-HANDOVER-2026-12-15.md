# Remote collaboration studio — Claude setup and delivery handover

Prepared 14 December 2026 for work starting Tuesday 15 December 2026, Europe/Lisbon.

## Start here

Continue the existing desktop application. The owner wants an inviting, premium **virtual studio** where producers, singers, musicians and writers can see each other, talk, write and record together with a very easy connection flow. Treat the studio experience, reliable audio and safe routing as core product requirements.

The working implementation is named **SB Connect / SoundBunker Connect, version 0.1.0-beta.1**. The public name and logo are now **undecided**. Steven rejected the recent logo attempts and permits a completely independent, catchy name endorsed **“Powered by SoundBunker.”** Do not treat any generated logo or suggested name as approved. Engineering can proceed while branding is resolved.

Repository: https://github.com/Soundbunkeralgarve/soundbunker-website

Audit baseline: main `2204852e961913ec5604541ea89a45035f0c91a1`. Last desktop-source change verified: `b49ccab35a4246f1de3a3cdb456cb453c90da177` on 7 December. Pull current main and inspect newer changes before starting. This handover records an audit, requirements and next work; it does not claim that the remaining features have been delivered.

## Latest owner requirements — acceptance targets

1. Built-in webcam feeds with clear, easy-to-view participant cameras throughout the session.
2. Multitrack audio, with separately identifiable and recordable vocal and instrument tracks.
3. Audio communication/talkback **and actual text chat**.
4. A control room in which approved participants can take the engineer/control role.
5. Writing rooms and collaboration sections, with shared creative work visible and easy to use.
6. Clean vocal and instrument recording, retained locally and exchanged through the project workspace.
7. A very easy invitation, connection and sound-check process that prevents unsafe feedback routes and clearly helps users resolve problems.
8. A space that **looks and feels like a virtual studio**: premium, interactive, fun and welcoming, with functional studio controls and visible collaborators.

These are required outcomes. Existing source only partially covers them; use the status matrix below rather than assuming a requirement is already complete.

## Product experience and visual direction

Build one coherent studio shell, with clear rooms/workspaces and a consistent session identity. Keep cameras, who is speaking, the active engineer, connection health and recording state understandable at a glance. Interface complexity belongs behind progressive controls; the normal path should be **Join → Check camera and sound → Enter studio → Create/record**.

- **Control Room:** central shared-DAW/production stage; a prominent, resizable camera rail or grid; participant/channel strips; a clear transport/recording desk; persistent talkback and a collapsible text-chat dock. Let users pin a camera, enlarge the active performer and return to the whole room without losing audio or recording state.
- **Writing Room:** shared lyrics, notes, lyric prompting and project references, with collaborators’ cameras still visible. Define real writing/breakout-room membership and audio isolation before displaying room-switch controls. Preserve edits and permissions when moving between spaces.
- **Recording space:** named source tracks with input meters, arm/mute/monitor state, a conspicuous recording indication, takes and local-save/upload progress. Users must be able to tell a clean local take from a live guide feed.
- **Collaboration space:** invitations, participant roles, project files, takes, notes and handover controls within the same studio experience. Existing split-sheet functionality can remain available without dominating the main session.
- **Feel:** restrained dark studio surfaces, carefully used colour, readable typography, comfortable spacing and tactile controls. Use real waveforms, live meters, active-speaker cues, responsive interactions and collaborator activity to make the room engaging. Do not invent signal activity, recording success or connection quality for appearance. Keep motion optional and the interface usable on smaller laptop screens.
- **Branding:** a new product identity with “Powered by SoundBunker” is allowed. Do not let naming delay the functional studio build. Final logo/palette approval remains open.

The virtual-studio layout is a core deliverable, not an optional finishing task. Produce a working preview using real session state and get it into the first reviewable development slice.

## Verified progress

| Area | Present in source / verified evidence | Work still required |
| --- | --- | --- |
| Webcam | Built-in local/remote WebRTC camera tiles and a camera toggle | Studio camera layout; physical Mac/Windows permissions, device changes and reconnect QA |
| Voice communication | Separate talkback with echo cancellation | Clear talkback controls, headset/preflight checks and real WAN testing |
| Text chat | No chat composer/history or free-text message handler found | Actual private room-scoped text chat, sender/time identity and defined reconnect/history behaviour |
| Audio feeds | Separate participant performance feeds; eight stereo DAW bridge slots across up to six members | Easy track naming/assignment, safe monitoring, real DAW routing and interface QA |
| Multitrack recording | One mono/stereo clean local take per performer; separate incoming guide feeds | A coherent multitrack workflow: input/source selection, arming, take management, timing/alignment metadata and clear shared recording state; no full all-input recorder/timeline was found |
| Clean takes | Local 24-bit PCM WAV capture, local retention and Dropbox upload path | Multiple-input behaviour, sample-rate/channel accuracy on real interfaces, interrupted session recovery and alignment/import checks |
| Engineer handover | Owner-approved engineer change and per-member permissions | Clear control-room request/accept/release/reclaim UX, race/disconnect recovery and genuine handover tests |
| DAW screen | Selected screen share is view-only | Do not describe this as operating another participant’s DAW |
| Writing/collaboration | Private project rooms; Lyrics, Files, Notes and Splits tabs; scrolling lyric cues | Dedicated studio/writing/collaboration workflow and any true breakout-room system |
| Joining | Verified account login; single-use 32-character invitation codes; automatic peer negotiation | Copyable invitation links/deep links, simple guided joining and camera/audio preflight |
| Feedback protection | Local performance monitoring off; echo-cancelled talkback; receiving app mutes that participant’s talkback while their performance feed is present; screen-share audio off | Verified mix-minus routing, loop/duplicate-route protection, guided headphone/level checks and an immediate audio-stop control |
| Backend | Live private tables and RPCs exist; unauthenticated endpoints reject access | Authenticated multi-user end-to-end testing, Dropbox path/permissions and recovery acceptance |
| Network relay | TURN support exists in code | Production TURN environment names were absent at audit; configure and prove relay-only/restrictive-network sessions |
| Installers | Windows CI packaging passed; Mac AU validation failed | Fix Mac, build both Mac architectures, rerun smoke/validators and verify distribution/signing status |

No numerical “percent complete” is justified. The product has substantial source and a Windows build, but is not yet a verified client-ready virtual studio.

## Audio architecture and feedback-safety requirements

Keep camera, talkback, performance audio and DAW/studio return as distinct source types with explicit permissions. The live guide feed uses stereo Opus; the retained local performance is the clean PCM WAV. Do not describe internet guide audio as lossless studio recording or sample-synchronous remote performance.

Build a guided preflight that selects and confirms camera, microphone/instrument input, interface channels and output/headphones; checks permission/device availability and levels; explains a failed step in plain language; and offers a reversible test before entering a live recording. Do not start sending an untested loopback by default.

Implement and test per-recipient mix-minus: each participant must be excluded from their own return while still hearing the intended backing and other participants. Call return, remote monitoring and talkback must not be captured and resent as the DAW/performance source. Prevent duplicate monitor paths. Keep local performance monitoring off until the chosen route is verified; support interface direct monitoring without adding another delayed copy. Separate processing for conversation from the unprocessed clean take. Show clipping/overload and suspected-loop conditions; provide a prominent immediate **Stop audio** action. Design automatic loop protection conservatively and test it; a warning alone is insufficient to claim prevention.

Record each intended source independently with stable participant/track identity, sample rate, channel count, take identity, timestamps and alignment information. Define the shared record/stop/arm behaviour and how clean local takes are collected if a participant disconnects or an upload fails. Final alignment must account for network/device delay. Do not promise zero-latency playing or automatic common DAW timelines that the implementation has not proved.

Use real vocals, instruments, silence, clipping, channel swaps, stereo files and reconnects in acceptance testing. Verify the raw WAV and the DAW import, not just that a file was created.

## Control room and permission boundary

Any **approved** collaborator should be able to request or receive the engineer seat through an understandable handover. Preserve owner authority and explicit audio, MIDI, writing, upload and download permissions. Define who can grant/revoke control, what happens when two people request it, how the owner reclaims it, and how recording survives a host loss. Reset stale screen/MIDI/audio routes on handover.

The current app deliberately provides no remote mouse, keyboard, clipboard, shell or personal-file access. Engineer-seat handover is different from remote operation of someone else’s DAW interface. If the intended product requires remote DAW GUI operation, treat that as a separate incomplete feature requiring an isolated, scoped studio workspace, explicit consent, revocation and tests before enabling it. Do not silently add unrestricted desktop control or mark it complete with a decorative button.

## Actual build and test evidence

Latest verified desktop workflow:
https://github.com/Soundbunkeralgarve/soundbunker-website/actions/runs/47848060486

- **Windows succeeded:** VST3 validation, Electron startup, real local two-peer audio/data smoke, installer generation and checksums. Artifact `sb-connect-beta-Windows`, ID `16073131300`, size 122,839,677 bytes; expiry 6 January 2027. Retrieve through authenticated GitHub Actions and verify checksums. This is a testing artifact, not proof of clean-machine/physical DAW/WAN acceptance.
- **Mac failed:** VST3 validator reported 94 passed, then `auval -v aufx SBCA Soun` failed AU discovery/registration: “Cannot get Component's Name strings”, version error `-50`, “FATAL ERROR: didn't find the component”, exit 2. Mac smoke and DMG packaging did not run. Job: https://github.com/Soundbunkeralgarve/soundbunker-website/actions/runs/47848060486/job/146729057304
- The combined release was skipped; no successful public beta release was verified. Release tag `sb-connect-v0.1.0-beta.1` returned 404.
- Audit-day server tests: **5/5 passed**, including PostgreSQL/PGlite enforcement.
- Audit-day desktop syntax check passed. Local desktop tests: **7/8 passed**, with the remaining test blocked by missing `@julusian/midi` in this audit container. This is an environment limitation, not an established application regression; install locked dependencies on the target development machine and rerun.
- None of this substitutes for actual Cubase/Logic, audio-interface, MIDI keyboard, multi-user WAN or clean-install testing.

## Server setup checked on 14 December

Production: https://www.soundbunker.pt

SoundBunker Supabase project: `mshjykmopgvvupmymgxb`.

Read-only checks confirmed eight live `sb_connect_*` tables: `invites`, `members`, `rooms`, `signals`, `sources`, `split_approvals`, `splits`, `uploads`. All have RLS enabled, no direct anon/authenticated CRUD privileges, and service-role CRUD access. Five matching RPCs exist and deny direct anon/authenticated execution. These are configuration checks, not a complete security audit or an authenticated session test.

`SUPABASE_SB_CONNECT.sql` defines seven tables; the extra live `sb_connect_sources` is not defined there. Inspect current objects and migration history before any change. The SQL contains unconditional CREATE statements: **do not blindly rerun it against the configured live database.** Preserve existing data and public service behaviour.

Vercel project `prj_8SUIaZyGt69z5stK2anjnuKCG03i`, team `team_IZTKagl1CVuaWOZhxFz6jX3r`. Metadata-only inspection found these production variable names:

- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
- `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, `DROPBOX_REFRESH_TOKEN`, fallback `DROPBOX_ACCESS_TOKEN`.
- **Absent:** `SB_CONNECT_TURN_URLS`, `SB_CONNECT_TURN_USERNAME`, `SB_CONNECT_TURN_CREDENTIAL`.

No values are included here. Presence of a name does not prove that the credential works. Keep privileged keys server-side; never place them in the desktop renderer, browser, handover or logs. Configure a suitable TURN service through authorised server settings, without purchasing an unapproved plan. Prove a relay connection on restrictive separate networks before claiming reliable worldwide access.

Safe production GET checks returned `401 {"error":"Not signed in"}` for `/api/sb-connect?action=rooms` and `/api/sb-connect-upload`. No room, invitation, file, recording or account was created by this audit. Actual authenticated room/Dropbox workflows remain to be tested.

The enforced internal storage root is `/SoundBunker Connect/<room UUID>`. Keep existing app IDs, API names, database objects and Dropbox paths stable during the public rebrand unless a reviewed migration is necessary. A new marketing name does not require renaming stored projects.

## Source map and reproducible setup

| Path | Purpose |
| --- | --- |
| `sb-connect/README.md` | Existing setup, DAW routing and permissions instructions |
| `sb-connect/package.json`, `sb-connect/package-lock.json` | Desktop dependencies, version, platform packaging |
| `sb-connect/main.cjs`, `preload.cjs`, `lib/` | Desktop authority boundary, native MIDI, local files/recording and bridge |
| `sb-connect/app/` | Studio UI, WebRTC, audio graph, performance capture and shared work |
| `sb-connect/bridge/` | VST3/AUv2 bridge, CMake and native tests |
| `.github/workflows/sb-connect-beta.yml` | Mac/Windows build, validators, smoke, artifacts and prerelease gate |
| `api/sb-connect.js`, `api/sb-connect-upload.js`, `api/lib/sb-connect.js` | Authenticated room, signals, permissions, Dropbox transfers and split workflow |
| `SUPABASE_SB_CONNECT.sql` | Initial schema/RPC implementation; inspect live state before use |
| `test/sb-connect.test.mjs`, `sb-connect/test/core.test.cjs` | Server and desktop focused tests |
| `docs/SOUNDBUNKER-APP-READINESS.md` | Separate website/PWA readiness; not the desktop collaboration application |

Use a supported Mac/Windows developer environment with Node 24, native compiler/toolchain and CMake 3.25+ for the bridge. Follow the workflow for platform-specific details and pinned SDK revisions. From repository root:

```bash
node --experimental-vm-modules --test test/sb-connect.test.mjs
```

From `sb-connect/`:

```bash
npm ci
npm test
npm run check
npm run test:bridge
node scripts/copy-bridge.cjs
npm run smoke
npm run dist
```

For Mac, retain the workflow’s universal bridge configuration, ad-hoc signing/installation, `auval -v aufx SBCA Soun` and `ctest --test-dir bridge/build -C Release --output-on-failure` while diagnosing the failure. Inspect bundle layout, executable/exported factory, AudioComponents metadata, architecture and registration evidence; do not guess a fix from the error alone. Prove actual PCM delivery and Logic discovery after repairing it.

**Release automation caution:** changes under `sb-connect/**` trigger the beta packaging workflow on main. If both jobs pass, its release job can publish an unsigned GitHub prerelease. Keep ordinary implementation in a reviewable branch/PR and inspect that workflow before a main merge. A public release, paid launch and signing/notarisation status must be reported accurately. Documentation in this handover’s `docs/` path does not itself match that desktop-build path filter.

## Claude’s starting order tomorrow

1. Pull current source; reproduce the Mac AU failure; repair and prove AU registration, live PCM, Electron smoke and Mac ARM/Intel packaging. Retrieve/inspect the Windows artifact and distinguish unsigned beta packaging from production signing.
2. Build the first usable virtual-studio slice around the existing room, webcams, active engineer, talkback, input meters, clean recording and files. Include guided joining/preflight and camera visibility in this first preview. Avoid waiting until the end to address the studio feel.
3. Add real text chat and the writing/collaboration-room workflow; implement clear approved control handover and recovery.
4. Complete the independent multitrack/take workflow and feedback-safe routing. Add meaningful audio-graph, recording, permission and reconnect tests; verify the easy setup path with a nontechnical performer.
5. Configure/prove TURN and run real multi-person Mac/Windows sessions on different networks with Cubase and Logic, a vocal mic, an instrument and MIDI. Record latency/dropouts, feedback/duplicate-monitor behaviour, clean-take integrity/alignment and transfer recovery.
6. Resolve name/logo with Steven before public rebranding. Update the coming-soon website advert only after that decision. Keep Crude City, TicketBunker, existing software installers, bookings and other SoundBunker services outside this implementation’s scope.

## Acceptance and hand-back

Demonstrate the full journey: invited singer/instrumentalist joins through the simple flow; camera and sound check succeed; everyone remains easy to see; participants talk and text; writing is shared with correct permissions; named independent tracks record cleanly; an approved person takes the engineer seat; loopback never duplicates the call return; a connection drop preserves local recordings; clean takes reach the correct private project and import into the DAW.

Also test removal/permission revocation, expired/reused invitations, closed rooms, older-device invalidation, simultaneous document edits, interrupted uploads and changed split proposals. Verify room isolation and who can receive camera/audio/files after each change. Test comfortable operation at laptop sizes, keyboard access and reduced motion. Do not describe untested routing or remote control as complete.

Return the branch/PR and exact commit, changes delivered, actual setup performed, validator/test results, artifact URLs/checksums, physical DAW/WAN evidence, remaining blockers and the next concrete action. Keep implemented, configured, automatically tested and physically verified states separate. A visual mockup, a successful installer build and a client-ready studio are different milestones.


## Approved tactile design kit — 14 December

Steven approved the realistic room/console concept, then requested a separate writing lounge and near-guided mic/DAW setup. The current design is in [draft PR #237](https://github.com/Soundbunkeralgarve/soundbunker-website/pull/237), branch `design/virtual-studio-20261214`, design commit `ad17b1e97ae5d666822eafa3b182b68920f384a1`.

[Open the owner-private interactive preview](https://soundbunker-virtual-studio-console.loftymusic.chatgpt.site). This is a separate owner-only design Site, not a change to the public SoundBunker website or a native app release. The product name/logo remain undecided; use “Powered by SoundBunker.”

Start with `design/virtual-studio/README.md`, `tactile-preview/`, `TACTILE-DIRECTION.md`, `ROUTING-EXPERIENCE.md`, `TOKENS-TACTILE.json` and `QA-TACTILE.md`. The earlier `preview/`, three appearance presets and `build-preview.py` describe a superseded page layout. Use `python design/virtual-studio/build-tactile-preview.py /absolute/output/path` to produce the current standalone studio, device reviewer and Claude handoff ZIP. The ZIP includes this technical handover.

The approved interface opens into a full-room environment, four mounted camera monitors and a continuous physical mixing console: walnut, charcoal brushed metal, leather, machined faders, rotary controls, illuminated switches, VUs and integrated transport. Four architectural environments, phone derivatives, fictional camera portraits, two material textures and the approved concept are included. Keep controls as genuine HTML/native components, not invisible hit areas over a picture. Preserve the same tactile language on Mac/web, iPad and phones with suitable camera/channel arrangements.

### Guided setup and writing lounge — implementation requirements

- Offer the recommended two-display arrangement (session/cameras on one, DAW on the other) and a usable one-display path. A singer joining from a phone need not run a DAW; distinguish performer setup from the lead engineer’s DAW/bridge setup.
- Enumerate actual audio devices and hardware channels. Let the performer name/select their mic or instrument, choose an approved destination such as channel 1 / Lead Vocal, and show the source → engineer channel → recordable DAW destination plainly. Guide plug-in placement, audio driver, channels and return route with simple prompts matched to OS/DAW/version and supported bridge capabilities.
- Treat “any DAW” as a compatibility goal. Cubase requires physical host QA; Logic has the current AU blocker; Pro Tools has no AAX build and needs its documented standalone/import fallback. Other host profiles remain unverified until tested. Do not silently change a DAW’s audio settings or promise automatic routing that the integration cannot perform.
- Prove headphones, input identity, input level/clipping, clean recording destination and a separate mix-minus return path. Keep mic/instrument, talkback, guide feed and DAW return distinct. Add recovery/undo, driver-change/reconnect and Stop audio behaviour; checkbox acknowledgements alone do not verify safety.
- Make Lounge a genuine separate writing/step-out scope. Enforce camera/audio/data membership and chat/document permissions server-side and in the media graph. Show occupants, pause main send/return by default, make monitoring explicit, preserve scope-specific drafts, and provide a clear return. Do not leak main/Lounge messages, camera or audio across scopes. Returning must not unexpectedly enable talkback or a mic.
- Confirm the effect of stepping out during a live/local take and preserve recoverable recordings. The prototype stops its simulated transport after confirmation; production recording policy must be explicit and tested rather than inferred from the design animation.

The prototype demonstrates these interactions with labelled sample sources and local state only. It does not access cameras/mics, connect participants, enforce production privacy, record clean takes, change DAW routing or provide native phone apps. Browser checks covered 320–1440px, a full-size console visual review, the demo connection flow, Lounge chat/draft separation and record/step-out/talkback states. See `QA-TACTILE.md` for precise evidence and limits. Real hardware, DAW, native-device and WAN acceptance are still required; none of the verified engineering blockers above are superseded.
