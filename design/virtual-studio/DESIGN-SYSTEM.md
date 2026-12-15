# Virtual studio — imagery, styling and platform handoff

> Current visual composition: use [TACTILE-DIRECTION.md](TACTILE-DIRECTION.md) and `tactile-preview/`. The prior sidebar/card arrangement and three preset skins below are superseded; retain the platform, accessibility and true-state contracts where applicable.

Prepared 14 December 2026. Design package for web, the Mac desktop app, iPhone, Android phones and iPad/tablet layouts. The product’s public name and logo remain undecided; use **Studio** as a neutral preview title and **Powered by SoundBunker** as the endorsement.

## What this package establishes

A premium creative environment with four recognisable rooms, persistent collaborators, clear recording controls and an easy path into a session. The spatial imagery supplies atmosphere; genuine app components supply every control, label, meter and state. A camera tile, recording button or connected badge in a design preview does not establish a working native media feature.

Use the existing application and [technical handover](../../docs/REMOTE-COLLAB-CLAUDE-HANDOVER-2026-12-15.md) for verified implementation/build status. This package does not resolve the Mac AU build failure, add TURN, create chat/multitrack services or publish a phone app. It gives Claude the visual assets, component contract and adaptive layouts to implement those capabilities coherently.

## Visual direction

Graphite, charcoal and warm walnut form the studio architecture. Restrained aqua and violet identify actions and creative activity. Surfaces feel carefully made: fine borders, modest depth, generous space and readable type. Avoid chrome effects, fake equipment labels, decorative walls of LEDs and overfilled glass panels. Make the room engaging through responsive controls, visible collaborators, shared ideas and meaningful activity.

The app should feel welcoming to a singer on a phone and useful to an engineer at a Mac. Keep one primary action per task. A performer should reach the input and clean-take controls without understanding buses or networking. The engineer can reveal routing detail without making everyone else navigate it.

### Room skins

| Room | Architectural asset | Foreground workspace | Persistent essentials |
| --- | --- | --- | --- |
| Control Room | `assets/control-room.webp` | Shared DAW stage, engineer seat, independently named audio channels and recording desk | Cameras, talkback, text-chat access, recording and connection state |
| Writing Room | `assets/writing-room.webp` | Shared lyrics/notes, cue controls, references and ideas | Cameras, who is editing, save/conflict state and talkback |
| Live Room | `assets/live-room.webp` | Vocal/instrument inputs, arming, clean takes and performer focus | Cameras, selected source, input level, local record state and Stop audio |
| Collaboration Lounge | `assets/collaboration-lounge.webp` | Chat, participants, invitations, files, take review and preparation | Cameras, room identity, engineer role and permission status |

Room selection changes the workspace. In the production app, a genuine room/breakout move must also respect media membership and audio isolation; a visual tab alone does not move anyone’s call. Make the distinction explicit before implementing breakout rooms. Preserve a local recording and unsaved writing when changing views; do not silently discard or reroute either.

### Three appearance presets

Use `data-skin="afterhours"`, `"warm"` or `"daylight"` in the preview. Theme colours are in [TOKENS.json](TOKENS.json).

- **Afterhours:** graphite panels, warm architecture, aqua primary actions and violet creative accents. Default studio appearance.
- **Warm Session:** deep brown/graphite surfaces and soft amber actions for a more intimate writing-session feel.
- **Daylight:** warm light panels with dark text and deeper aqua/violet accents. Preserve the same hierarchy and controls.

These are interface skins over the four room artworks. They are not three separate photographic lighting renders per room. Theme changes never alter audio, privacy, permissions, recording or room membership. Keep colour as a preference rather than a status signal.

## Image use and asset contract

Room artwork is decorative architecture, without people, printed controls or UI text. Place it in a masked scene surface with an appropriate scrim; keep normal text and interactive controls on opaque or reliably contrasted panels. Crop with `object-fit: cover` and preserve the architectural focal point. Do not depend on a particular crop to reveal an essential control.

Use a smaller image export on phones and larger exports where supported by the final asset manifest. Load the active room first and defer unseen rooms. Keep a plain colour fallback so the session remains usable before an image appears or when it fails. Assets should not be required for camera/audio setup or to find Stop audio. Avoid parallax or animated camera moves through the room.

Participant portraits supplied with the design package are fictional demonstration imagery. Label the preview accordingly. In production, a participant tile uses their actual camera feed or a consented profile image/initials. It must not substitute a portrait for a live/off camera state.

## Adaptive layout contract

Respond to available CSS width/window size and input capabilities, rather than assuming a device model. A resized Mac window and browser window must reflow. An iPad can use either orientation, touch or a pointer. Orientation changes must retain session state.

| Available width | Layout | Cameras | Secondary work |
| --- | --- | --- | --- |
| 1280px and wider | 196px room rail, flexible central studio and roughly 320px utility dock | Persistent 2×2 tiles with pin/enlarge; show participant count and access to remaining members | Chat and collaboration tools in the dock; track desk below the stage |
| 1024–1279px | Compact 76px rail, flexible studio and compact dock | Preserve a readable camera grid before adding detailed metadata | Collapse optional routing/detail; keep primary controls visible |
| 768–1023px | Touch-first rail with a flexible main workspace | Camera rail/grid above the stage or workspace; pinned performer can enlarge | Utility dock stacks or becomes an accessible sheet; only one detail sheet open |
| 601–767px | Small-tablet layout with bottom room navigation | Short grid/rail remains visible | Focused workspace sections; individual track details expand in place |
| 320–600px | Single-column phone workspace and safe-area-aware bottom navigation | 2×2 tiles or swipeable rail with a pinned performer; video must not become a hidden-only tab | Focused Record/Write/Chat surfaces; show essential controls without a miniature desktop mixer |

Use 44px minimum targets and prefer 48px for the common touch actions. Keep 8px or more between adjacent small controls. Avoid horizontal page overflow at 320px. A named timeline can scroll inside its own surface, with a clear affordance; normal text, chat and forms should reflow. Do not shrink a desktop screenshot to create a phone layout.

### Per-platform behaviour

- **Mac and desktop web:** keyboard access, clear focus, optional shortcuts, resizable panes and deliberate hover feedback. Do not rely on hover for labels or critical controls. Keep the primary recording workflow usable in a small laptop window.
- **iPad/tablets:** large touch controls, camera pinning, comfortable lyric editing and drawers that retain context. Pencil support, if added, is an enhancement to writing; typing and keyboard operation remain available. Landscape and portrait share the same room and take state.
- **iPhone/Android:** a real remote participant flow: join, camera, talk, choose a supported input, record a clean local take and share it. The phone is useful without a full desktop mixer. Do not imply that it operates a Mac DAW merely because a control-room screen is visible.
- **Native engineering validation:** device permissions, camera selection, hardware input/channel support, audio routes, interruption handling, background execution, storage, deep links and upload recovery must be implemented and verified on each target platform. UI layouts do not establish parity or native app availability. Validate supported background behaviour before making promises about camera or recording while the app is inactive.

## Cameras and session presence

Keep faces easy to see. Use a roughly 16:10 tile, participant name, camera/mic state and an unambiguous active-engineer marker. Pinning changes local view only; identify that scope. A speaking cue must derive from actual talkback activity in production. Use text/icon plus a border so a colour change is not the only signal. A camera-off tile shows initials and “Camera off”, rather than a frozen image presented as live.

The initial preview uses four fictional participants. The current implementation’s six-member room limit remains the engineering baseline; visible tile count does not define capacity. Show overflow participants explicitly and keep their mute/camera state reachable. Never automatically turn someone’s camera or microphone on when opening a room or changing a skin.

## Recording desk and audio clarity

Every source/track needs a stable name, participant identity, input selection and arm/mute/monitor state. Keep **live guide feed**, **talkback**, **DAW return** and **clean local take** distinguishable. Use tabular numerals for time and format data. Track colours help orientation but never replace names.

Record uses a consistent red icon/state with the word “Recording”; avoid a blinking-only signal. Local recording, local save and remote upload are separate states. The app must not show “Shared” until the transfer has been acknowledged. A network drop should explain what happened to the locally retained take. The preview may illustrate these states only while clearly labelled **Design preview**.

Show input level and clipping without making decorative meters look like real incoming sound. In the working app, meter data and waveforms must reflect the actual source/take. Keep raw recording format and channel information available in take details; do not turn an Opus guide feed into a “lossless” claim.

## Feedback-safe joining and control handover

The main join path is **Invitation → Camera and sound check → Enter studio**. Use short steps with device selection, output/headphone confirmation, an input-level test and a clear retry path. Media should remain off until the user deliberately enables the intended source.

A live setup must verify separate routes and per-recipient mix-minus: exclude each participant from their own return while retaining the intended backing and other participants. Do not recapture the call return into the performance/DAW source. Keep safe monitoring defaults and prevent duplicate paths. Include a prominent **Stop audio** control on every live workspace, reachable above phone bottom navigation; it stops unsafe audio without deleting takes or exiting the room. Distinguish a missing/unsafe route from a general connection error, with a practical fix beside it.

The active engineer is visible in the Control Room and session header. Use **Request control → Approve handover → Release/reclaim** states. Approved members can receive the engineer role; a visual “Take control” button must not bypass owner authority. Define concurrent requests and host-disconnect recovery. Engineer-seat handover is separate from remote mouse/keyboard access to another computer; follow the existing technical handover for that boundary.

## Component states and interaction finish

| Component | Required states | Presentation rule |
| --- | --- | --- |
| Connection | Checking, connecting, connected, reconnecting, failed; advanced route detail | Show a useful sentence; do not paint “Connected” before acknowledgement |
| Camera tile | Off, requesting permission, live, device lost, reconnecting, pinned | Preserve identity and layout while video is unavailable |
| Talkback/input | Off, enabled, muted, permission blocked, no source, clipping, suspected loop | Pair icon/label with colour; expose a reversible recovery action |
| Recording | Idle, armed, recording locally, saving locally, saved, upload pending, uploading, shared, failed | Preserve distinctions; never promise remote delivery from a local save |
| Chat | Empty, composing, pending, sent, failed/retry, unread | Keep sender/time identity and room scope; retain a draft during a view change |
| Writing | Empty, editing, saving, saved, conflict, offline draft | Do not overwrite another writer silently; make recovery understandable |
| Engineer seat | Owned, available/requested, pending approval, accepted, disconnected, reclaimed | Make who has authority clear before a change |
| Artwork | Loading, loaded, missing | Fall back to the same usable panel hierarchy |

Use short 140–220ms transitions for ordinary interactions and at most 320ms for a room-view transition. Honour reduced motion. Provide keyboard and touch alternatives to drag, swipe and pane resizing. Restore focus after a dialog closes. Announce important asynchronous results politely; reserve urgent interruption for an immediate audio or recording issue.

Small moments of play can include choosing the room/skin, pinning collaborators, simple chat reactions and tactile transport feedback. Keep them quiet and optional. A celebratory flourish must not obscure recording, privacy or connection state.

## Accessibility and implementation checks

Text should meet 4.5:1 contrast for normal copy and 3:1 for large text; meaningful control boundaries/focus need 3:1 against adjacent surfaces. The supplied token pairs for body/muted text and filled buttons were checked against their declared surfaces. Photographic overlays and runtime colours still need checking in the final UI. Use the strong-border token for controls that need it; the ordinary line can remain decorative.

Use semantic buttons, named form controls, visible focus, correct pressed/expanded states and usable tab order. Avoid colour-only status. Do not put an interactive button inside another interactive element. Respect native text scaling and browser zoom; keep lyrics and chat readable without horizontal page scrolling.

Before hand-back, review web and Mac-size layouts plus tablet portrait/landscape and 320/390px phone widths. Test keyboard navigation, camera pinning, room/skin switching, focus restoration, safe-area spacing, a long participant name, an empty room, a missing image, a multiline chat and a reconnect/error state. Check that the design preview never requests real camera/audio access or presents a local UI action as a completed server operation.

## First implementation slice

1. Establish tokens, room shell and image fallbacks without changing audio routes.
2. Bind camera tiles, engineer identity and existing recording state to actual app state.
3. Implement simple joining/preflight and persistent safety controls.
4. Add real chat, the writing/collaboration workflow and the independent track/take work identified in the technical handover.
5. Validate native media/route behaviour on target devices before calling Mac, web, iPad and phone capabilities equivalent.

Return the implemented files and platform screenshots, list which components use real state, and distinguish design-preview interactions from delivered recording/network features. Keep the new public name/logo pending Steven’s choice.
