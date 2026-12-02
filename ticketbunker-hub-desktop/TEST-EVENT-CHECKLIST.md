# Check-in Hub: test event checklist

Run this once on a Mac and once on a Windows laptop before the hub is used at a real event. Use a test event, never a live one. Tick each box. If a box fails, write down what you saw on each screen and stop that section.

## What you need

- [ ] The hub laptop with its charger, and the Hub installed from the Organiser Portal → App Downloads.
- [ ] At least **3 phones** running **TicketBunker Scanner** (ideally 1 iPhone and 2 Android), each signed in as door staff for the test event.
- [ ] A **portable travel router**. It doesn't need a SIM or an internet connection.
- [ ] A test event with at least 10 tickets: 6 normal, 2 VIP and 2 refunded or cancelled. Print 3 of them and keep the rest on a phone screen.
- [ ] A second power socket or a power bank for the router.

## 1. Install and first open (at home, online)

- [ ] Mac: open the DMG, drag the Hub into Applications and open it. There should be no "damaged" or "unidentified developer" warning. The icon is the orange TicketBunker ticket.
- [ ] Windows: run the installer. If "Windows protected your PC" appears, choose More info → Run anyway, then finish setup. The Hub opens from the Start menu and the desktop shortcut.
- [ ] No Node.js or anything else was installed.
- [ ] In the Organiser Portal, choose the test event, then **Open installed hub app**. The Hub opens on that event.
- [ ] Sign in to the Hub with the organiser account, then download the event. The ticket count matches the portal.
- [ ] Quit the Hub and open it again. It's still signed in and the event is still downloaded.

## 2. Pair the phones (router, no internet)

- [ ] Power the travel router with **no internet cable**. Connect the laptop and all 3 phones to its Wi-Fi.
- [ ] Turn off mobile data on every phone, so nothing can quietly use 4G or 5G.
- [ ] If the laptop asks whether to allow incoming or local network connections, choose **Allow**. On iPhone, allow **Local Network** for TicketBunker Scanner.
- [ ] In the Hub, pick each staff member and show their pairing QR. On each phone, tap **Connect to local hub** and scan it.
- [ ] All 3 phones show **Connected** in the Hub, and each phone shows the right event name.

## 3. Scanning with no internet

- [ ] Scan a normal ticket on phone A: **APPROVED**.
- [ ] Scan the same ticket on phone B: **ALREADY SCANNED**.
- [ ] Scan the same paper ticket on phones B and C at the same moment: only one of them shows APPROVED.
- [ ] Scan a VIP ticket: **VIP · ENTRY APPROVED**.
- [ ] Scan a refunded or cancelled ticket: rejected.
- [ ] Scan a ticket from a different event, and a random QR code: both rejected.
- [ ] Scan a ticket shown at low brightness, and one on cracked or folded paper. Note any slow or failed reads.
- [ ] The Hub's check-in count matches the number of APPROVED screens.

## 4. Wi-Fi loss

- [ ] Walk phone C out of Wi-Fi range (or turn its Wi-Fi off) and try to scan. It should **pause** and not approve anyone. Within about 15 seconds the Hub shows it as disconnected.
- [ ] Bring phone C back. It reconnects without re-pairing, and the ticket you tried earlier still scans correctly once.
- [ ] Unplug the router for 30 seconds, then plug it back in. All phones pause, then reconnect. No ticket gets in twice.
- [ ] Join one phone to a different Wi-Fi network (such as a phone hotspot). It must not approve tickets and must say it can't reach the hub.

## 5. Laptop sleep and restart

- [ ] With the Hub open and the lid open, leave the laptop alone for 15 minutes. It should not sleep, and phones keep scanning.
- [ ] Close the lid for 1 minute, then open it. Note how long the phones take to reconnect. Expect scanning to pause while the lid is shut.
- [ ] Quit the Hub completely (it asks you to confirm), then reopen it. Earlier check-ins are still there. Phones reconnect, and an already-scanned ticket still shows ALREADY SCANNED.
- [ ] Restart the laptop and open the Hub again. Same result as above.
- [ ] Unplug the charger and run on battery for 10 minutes. Scanning still works.

## 6. Back online and finish

- [ ] Connect the router (or the laptop) to the internet. Within a few minutes the Hub shows 0 entries waiting to upload.
- [ ] The Organiser Portal report shows the same number of check-ins as the Hub, with the right staff names.
- [ ] In the Hub, choose **Finish event and release tickets**. The portal report stops saying "pending sync".
- [ ] Buy a new ticket online while the Hub is online. After **Sync tickets & entries** it scans as APPROVED.

## 7. At the real venue (on the day, before doors)

- [ ] Use the venue's own Wi-Fi only if it's private. Guest Wi-Fi often blocks phones from talking to each other, so use the travel router instead.
- [ ] Put the laptop where it's plugged in, has its lid open, and is central to every door.
- [ ] Walk to each door with a phone and scan a test ticket. Note any door with weak signal.

## Write down

- Laptop model and system (macOS or Windows version), Hub version (in the installer's file name, for example TicketBunker-Hub-1.0.5).
- Phone models, iOS or Android version, and Scanner version.
- The router model.
- Anything that failed, with a photo of each screen.
