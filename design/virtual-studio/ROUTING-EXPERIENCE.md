# Guided mic, DAW and room routing

Prepared 14 December 2026 for Claude’s virtual-studio implementation. This extends the owner’s approved tactile-console direction and the existing technical handover. The requirement is a simple guided route across DAWs; it is **not evidence that every DAW, phone or interface already works**.

## The experience to build

**Choose your mic → name your part → send it to the lead engineer’s channel → check headphones and return → join.**

Use a large physical-looking **CONNECT** key on the console. Keep advanced routing behind a detail control. A singer should be able to complete the normal setup without understanding plug-in formats, buses or network ports.

1. **Your space.** “One screen works. Two screens give the studio and your DAW their own space.” Offer **One screen**, **Two screens**, and **Phone / tablet performer**. Recommend the studio/cameras on one display and the DAW on the other; do not make a second display a condition of joining. In a real desktop build, support a detached session window and retain its placement. A phone performer does not need to run a DAW.
2. **Your role and DAW.** Ask **I’m recording**, **I’m engineering**, or **I’m writing**. Ask for DAW, version, operating system and interface only when needed. Recording from a phone can follow the clean-local-take path. Engineering profiles select a supported bridge or an explicitly configured audio-device route.
3. **Your input.** List actual available microphone/interface names, then the supported mono/stereo input channels. Prompt: “Sing or play a little. Is this your input?” Show a real meter, clipping/device-loss state and a retry path. Keep a separate optional talkback source. Do not select or enable an untested whole-system/loopback input by default.
4. **Your part.** Default friendly name **Lead Vocal**, with easy alternatives such as Guitar or Keys. Show a plain-language destination, e.g. **Lead engineer · Channel 1 · Lead Vocal**. Ask the owner/authorised engineer to approve assignment; choose another free slot when Channel 1 is occupied, never silently replace another performer. Show the same friendly name and channel on both sides. “Lead Vocal” is an audio-track label, not a MIDI channel.
5. **Your DAW route.** Show only the matching short recipe below and link to an expanded illustrated guide for the selected version. Walk the engineer through bridge/device selection, incoming channel, recordable destination and the studio-only return. Detect what the app can truly verify, and label manual steps clearly.
6. **Your sound check.** Confirm headphones/output, safe monitoring, a test at a quiet level, the backing return and the clean local-take destination. In production, require actual media/device/route acknowledgement before showing **Ready**. A preview checkbox or selected DAW is not a successful sound check.

Suggested visible prompts: **Choose microphone**, **Hear the session**, **Send to lead channel**, **Test my route**, **I hear it once**, **Fix an echo**, **Enter studio**. Keep **Stop audio** reachable throughout setup and the session.

## What the current source actually supports

`sb-connect/README.md` describes VST3 Audio/MIDI Bridge source for Cubase/compatible hosts, an AUv2 Audio Bridge source for Logic, and a native Mac virtual MIDI port. It distinguishes live stereo Opus guide feeds from retained local 24-bit PCM WAV takes. It does not synchronise two DAW timelines or provide remote mouse/keyboard control.

The audited Windows beta built; the Mac AU registration/validation failed, so Logic’s source route is not a released verified Mac workflow. Physical DAW/interface/WAN tests remain required. See `docs/REMOTE-COLLAB-CLAUDE-HANDOVER-2026-12-15.md` for the actual build evidence.

The current channel API accepts unique slots 1–8 and authorises assignment using room ownership (`api/sb-connect.js`, action `channel`). It is not currently a free-for-all performer routing control. Resolve the owner/engineer authority model explicitly before adding the new guided assignment flow. A friendly drop-down cannot bypass that permission check.

Native/browser input exposure varies by interface and platform. The final implementation must validate device/channel enumeration, audio-device sharing and sample rate on the target system. Do not paint eight selectable native inputs when only one browser capture stream is available.

## DAW profile contract

The host capabilities below come from official documentation. They establish the host’s general routing/formats, **not compatibility of this particular bridge**. These profiles must remain marked **Setup guide — host test required** until the specific app/bridge/DAW/OS/version combination passes the complete recording and return test.

| DAW | Guide to show | Integration status and limit |
| --- | --- | --- |
| **Cubase 14 / 15** | Choose the supported VST3 Audio Bridge on a dedicated input/bridge channel; select the same incoming slot used in the studio; route it into the intended recordable audio track; arm that track and test the saved take. | Bridge source exists. Current source README proposes input-channel insertion or a recordable routing path, both requiring physical Cubase QA. Cubase’s routing uses input buses for audio-track recording and output buses for playback. [Official Cubase 14 routing](https://www.steinberg.help/r/cubase-pro/14.0/en/cubase_nuendo/topics/mixconsole/mixconsole_routing_c.html). |
| **Logic Pro** | Choose the AUv2 Audio Bridge on a dedicated channel; select its incoming slot; feed a bus and select that bus as the input of a recording audio track; arm and verify the recorded file. | AU source exists, but Mac AU discovery/validation is currently blocked. Do not display **Connected to Logic** until repaired and tested. Logic channel strips expose input, output, sends, input monitoring and record enable. [Current Apple channel-strip guide](https://support.apple.com/en-tj/guide/logicpro/lgcpbc219210/mac); [accessible Apple reference](https://help.apple.com/logicpro/mac/10.1/en.lproj/lgcpbc219210.html). |
| **Ableton Live** | Use a validated VST3 route; select the incoming bridge track as a recording source where supported, or use a configured audio-device input; arm the destination and choose one monitoring path. | Candidate profile. Live supports VST3 and macOS Audio Units, but the SB bridge’s capture/print path still needs host QA. Use Live’s Audio From/arm/monitor concepts rather than promising automatic setup. [Formats](https://help.ableton.com/hc/en-us/articles/5937501570460-Supported-Plug-in-Formats), [recording and monitoring](https://help.ableton.com/hc/en-us/articles/7938193554460-Recording-Audio). |
| **REAPER** | Use a validated bridge on a dedicated track and a tested receive/record-output path, or a configured device input; arm, select the intended mono/stereo source and verify the file. | Candidate profile. REAPER supports VST3/AU and recording track inputs or processed outputs. SB bridge routing, timing and monitor behaviour still require QA. [Official capabilities](https://www.reaper.fm/about.php), [official user guide](https://dlx.reaper.fm/userguide/html/). |
| **Studio One** | Confirm plug-in discovery for the correct platform; use a validated VST3/AU bridge or configured input route; name, arm and test the destination audio track. | Candidate profile; check the user’s version/edition before promising third-party plug-in access. Vendor documentation confirms VST3 and macOS AU discovery, not this bridge’s recording behaviour. [Official plug-in guidance](https://support.presonus.com/hc/en-us/articles/360045544271-How-can-I-get-my-3rd-party-plug-ins-to-show-up-in-Studio-One). |
| **FL Studio** | Confirm edition and audio driver; choose the appropriate Mixer input/routing path; arm a dedicated recording track and choose the intended recording pickup. Test the returned audio before a session. | Candidate profile. Audio recording requires Producer Edition or higher. Vendor docs support external/internal recording and VST/AU discovery; the SB bridge path still needs QA. For a physical mic, keep a raw external-input recording separate from other routed signals. [Recording](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/recording_audio.htm), [plug-in installation](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/basics_externalplugins.htm). |
| **Pro Tools** | Show **Standalone audio route / clean-take import**. Guide a verified interface/virtual-device route where supported, or import clean local WAVs with their timing information. | Pro Tools uses AAX. No AAX bridge is included in this beta; never present the supplied VST3/AU as a Pro Tools plug-in. A proposed virtual-device route is not sample-accurate or proven merely because it appears in the wizard. [Official Pro Tools format comparison](https://www.avid.com/pro-tools/comparison). |
| **Other DAW** | Ask what it can accept: supported plug-in, configured audio-device input, or WAV/stem import. Start with the compatible route and explain each step. | Guided fallback, not an unconditional “any DAW works” claim. Store version/platform and the successful route so repeat setup is easier. |

Do not transplant desktop plug-in instructions into the phone flow. Phone/iPad participation requires its own permission, interface, interruption, background and upload-recovery validation. The visual two-screen guide is not remote operation of a collaborator’s computer.

## Feedback-safe signal contract

Keep these distinct: **performance input**, **talkback**, **studio/backing return**, **local clean take** and **DAW print track**.

- A performer’s raw mic/instrument is sent to its approved incoming channel. Retain the local clean take independently of the internet guide feed.
- The engineer’s shared return must exclude each recipient’s own incoming performance/talkback while retaining the intended backing and other performers. Do not capture the call return back into an outgoing studio/performance source.
- Let each user choose one monitoring path. Direct monitoring plus software monitoring can create a doubled/delayed self signal. Ableton explicitly documents choosing one of those paths; FL Studio likewise documents direct-monitoring alternatives. A safe default is local performance monitoring off until the selected route is proved.
- Test real source signal, selected channel, return identity and the saved file. A moving decorative meter or a user clicking **I hear it once** is not technical verification. Detect clipping/device loss, suspected feedback and duplicate return paths, and provide an immediate mute/recovery route.
- Safe return and monitoring are implementation requirements; do not describe the current prototype as feedback-proof or promise zero-latency ensemble playing.

## Lounge and writing breakout

The lounge is a real separate creative space, not simply another wallpaper. It can host writing, conversation and a break from the main session.

Production transition requirements:

1. Before leaving, make the recording state explicit. Do not discard a take, lose a draft or silently route an active recording into another room. Offer a clear finish/preserve-take path.
2. On entering the lounge, stop publishing main-session mic/talkback/camera as appropriate and remove main-session audio subscriptions. Display **In Lounge — main-session audio off**, plus who is present and who can hear the user.
3. Join the lounge’s separately authorised media/chat/writing scope. A person still in the Control Room must not receive lounge media or messages unless deliberately invited to that space.
4. An optional main-session listen-only feed, if built, must be explicit, visibly scoped and off by default. It must not be allowed to leak back into the lounge send.
5. **Return to session** restores only the approved main-room routes after a visible check. Do not automatically turn on a mic/camera or reuse stale engineer/track permissions.

The current implementation has project rooms and a shared notes/lyrics workflow; it does not yet prove this breakout routing. The design preview may show local room-state changes, labelled as preview behaviour. Native server/media membership and leak tests are required before advertising a private lounge.

## Completion evidence for Claude

Use at least two real participants on separate networks and the selected host/version, with a mic/instrument and interface. Prove selection → approved lead assignment → one monitoring path → actual recorded file → clean return. Exercise occupied slots, revoked permission, a lost device, rejoin, engineer handover, changing screens, leaving for the lounge and returning. Verify audio/chat isolation between rooms and preserve local recordings during failures. Record the profile’s tested DAW/OS/bridge versions and exact route rather than labelling every profile compatible.

No new plugin format, universal DAW automation, phone binary, service configuration or tested media route is delivered by this document. It supplies the user flow and source-grounded constraints for implementation.
