# Tactile studio preview — verification record

Verified 14 December 2026 against the current `tactile-preview/` source and portable HTML. This supersedes the earlier page-layout preview. The approved realistic room/console concept is implemented with real HTML controls, separate artwork and fictional participant portraits.

## Completed checks

- JavaScript syntax, unique HTML IDs, referenced UI IDs and portable asset embedding checked. The self-contained preview embeds 14 WebP assets and uses no remote scripts/styles. No microphone/camera capture, authentication, service requests, uploads or real audio-routing calls are present.
- Browser inspected at 320×740, 390×844, 412×915, 834×1194, 1194×834, 1280×900 and 1440×1000. No horizontal app overflow. Phones retain four camera views in two columns and two visible channel strips per bank; tablet layouts use four strips and wide desktop uses six. Transport remains visible at the bottom; shorter layouts scroll vertically. These are browser frame checks, not physical-device acceptance.
- An actual-size 1440px screenshot was visually inspected after final layout fixes: room surrounds the monitor bridge and continuous console, machined fader caps replace browser styling, monitor/headphone controls fit their section, and the transport remains readable. The reviewer toolbar does not cover the studio.
- Connection walkthrough exercised: two-screen choice → Cubase/OS profile → demo USB microphone → channel 1 / Lead Vocal → headphones and return-route acknowledgements → completion. Cubase is labelled physical host QA required. Checked acknowledgements do not establish an audio route.
- Main-session unsent writing was preserved across a Lounge visit. A private Lounge sample message and draft did not appear in main-session chat on return. Main and Lounge composers restore their own drafts; talkback returns off.
- Starting preview recording, choosing Lounge and approving the step-out confirmation stopped the simulated transport, retained local demonstration state, disabled main-channel inputs in the Lounge and left talkback off. Return to main is explicit. No real recording was created or stopped.
- Faders remain semantic range inputs beneath visible machined caps; controls have accessible names and keyboard focus styles. Reduced-motion styling and touch-sized primary controls are included. A separate source review checked room scope, draft separation, channel-bank breakpoints and truthful demo labels.
- Export builder verifies ZIP integrity and emits byte counts/checksums. Artwork provenance and hashes are recorded in `ASSETS.json` and `GENERATIVE-ASSETS.md`.

## Acceptance still required in the real application

This prototype changes local demonstration state only. It does not prove real webcam/audio, secure Lounge isolation, local 24-bit takes, remote room membership, control handover, hardware enumeration, plug-in placement, DAW recordability, mix-minus safety, latency, reconnect, native mobile capture or App Store readiness. Device selections are labelled examples, not actual detected inputs.

Implement and test the routing profiles in `ROUTING-EXPERIENCE.md`. “Any DAW” is a guided compatibility goal, not a verified universal capability: Logic has a current Mac AU blocker; Pro Tools has no AAX build and needs its specified fallback. Preserve the engineering blockers and test requirements in `TECHNICAL-HANDOVER.md` in the exported kit, or the repository handover under `docs/`.
