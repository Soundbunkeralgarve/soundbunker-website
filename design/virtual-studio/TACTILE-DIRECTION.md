# Tactile virtual studio — current visual direction

Updated 14 December 2026. Steven approved the realistic console concept shown in `concepts/tactile-studio-direction.webp`, then requested guided microphone/DAW routing and a writing lounge for stepping out of the main session. Public product name/logo remain open; the small endorsement is **Powered by SoundBunker**.

## Open directly into a studio

The full room fills the viewport. Four prominent camera monitors sit above a single continuous mixing console. Walnut cheeks, charcoal metal, a padded leather armrest, knurled rotary controls, deep fader tracks, illuminated keys, inset displays and warm VU meters create the machine itself. Use compact engraved labels and clear studio controls. The original sidebar/hero/card composition is superseded.

The approved concept is an art-direction reference. Its painted knobs, text and camera people are not functional UI or actual participants. The interactive implementation uses real HTML/native controls, the separate room backgrounds and clearly fictional sample portraits; it must not use a screenshot with invisible hit areas as the product interface.

`assets/console-metal.webp` and `assets/console-leather.webp` are subtle generated material textures. Use them behind genuine controls, with enough opaque scrim/contrast for readability. Room artwork stays visible around the console and monitor bridge. Lights reflect state in production; demo meters and transport are labelled examples.

## Tactile control hierarchy

- Six independent channel strips on desktop, with channel name, rotary pan, long fader, readable numeric value and separate record-arm, mute and solo keys.
- A central master section with inset VU examples, timecode, substantial play/stop/record keys, talkback rocker, master/headphone level and an immediate Stop audio control.
- Large physical room keys for Control, Write, Live and Lounge. Tools such as chat, lyrics, takes, participants and setup open as integrated studio displays/drawers.
- Cameras expand without leaving the room; camera-off states remain truthful. The active engineer is visible and handover requires approval.
- Phone/tablet layouts retain the materials and control language, with a touch-sized channel bank and essential transport. Do not shrink six desktop strips into unreadable miniatures. Controls need keyboard support and clear labels as well as a realistic appearance.

## Guided connection and DAW routing

The first-time route should be understandable to a singer or musician without audio-engineering knowledge:

1. Choose one display or the recommended two-display arrangement. Screen 1 holds the session/cameras and studio controls; Screen 2 holds the user’s DAW. Two screens are useful, not mandatory.
2. Choose the DAW. Show a short routing recipe matched to the actual supported bridge/host capability and mark unverified profiles honestly. Pro Tools must not be offered a nonexistent AAX plug-in.
3. Choose the actual microphone/audio interface and hardware input channel. Name the source (for example Lead Vocal), select the approved destination at the lead engineer’s desk and show the mapping in plain language.
4. Check headphones, input level, clipping, channel identity, destination and the separate return route. Apply a supported route only with consent; retain a recovery/undo path. A checked box is not a verified audio route.

Production should enumerate real devices and check them; the preview uses labelled example inputs. The lead channel is an incoming named performance source, not a shortcut that recaptures the master/call return. Keep guide feed, talkback, DAW return and clean recording distinct. A compatible source route still needs a recordable destination in the chosen host. Use the existing technical handover and the routing experience guide for the live implementation and tests.

## Writing lounge and stepping out

A lounge entry must be an understandable room change with an explicit **Return to main session** action. In production, step-out isolates both sent and received main-session audio, plus camera/data membership, while the person writes or works with invited lounge collaborators. Main-session monitoring is an explicit permission/choice, not an automatic leak. Show who is in the lounge and who remains in the main session.

The visual prototype can demonstrate this state locally, but production isolation must be enforced in room membership, signalling, media and data permissions. A scenery change does not establish privacy. Do not silently stop an active clean local take or lose drafts: confirm how recording continues or stops before moving, and preserve local recordings and writing. Returning must not unexpectedly enable an input, monitor path or microphone that was previously off.

## Implementation boundary

The current files are design assets and a local interaction prototype. They do not fix the Mac AU build, configure TURN, capture audio, connect remote users, record production takes or deliver native phone apps. Those engineering tasks remain in the technical handover. This direction supersedes the earlier generic page composition while retaining its useful room artwork and platform requirements.
