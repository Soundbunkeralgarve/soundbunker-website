# SoundBunker app readiness

Updated 14 December 2026.

The website now has a progressive web app foundation. It is a website that can open from a Home Screen in its own window on supported browsers. This is not an iOS binary, TestFlight build or App Store submission, and no native app has been published by this change.

## Included in this change

- A standalone web app manifest with SoundBunker branding, 192px and 512px icons, an Apple touch icon, and shortcuts to services, booking and the client area.
- Mobile bottom navigation to Home, Services, Book and Account, with active state and safe-area spacing. It appears only on explicitly approved site screens; admin, checkout, invoices and callback pages retain their existing flows.
- Browser installation is offered only when its real installation event is available. iPhone/iPad visitors can open optional Home Screen instructions. There are no simulated installation or App Store status claims.
- A generic offline screen for public marketing navigation. Reconnection is required for bookings, payments, uploads and the private client area.
- A mobile and desktop hero video with muted inline playback, a real Play/Pause control, still-image fallback, reduced-motion/data-saving behavior and background-tab pausing. Autoplay still depends on the browser and device settings.

## Cache and privacy boundary

`soundbunker-sw.js` stores one hand-written, generic offline HTML response in a dedicated cache. It never stores downloaded page HTML, API responses, uploads, customer files, authentication material, orders or payment details. It intercepts only same-origin GET navigations to an explicit public-page list, without query parameters. The client area, admin, APIs, payment routes, file downloads, other origins and all non-GET requests pass through untouched. Network responses always remain authoritative; offline booking or payment confirmation is not simulated.

Cache cleanup removes only this worker's earlier `soundbunker-offline-*` versions, preserving other product caches on the same origin. The Home Screen icon is a direct raster export of the existing SB favicon, without a visual rebrand.

## Checks before calling the web app released

1. Deploy over HTTPS and check the manifest, icons, script and worker return successfully on the production domain. Confirm the worker's scope and normal client sign-in/return flow.
2. On an actual iPhone and Android phone, check Home Screen installation, standalone launch, deep links, safe areas, mobile menu, keyboard, cookie settings and chat. Test account access, booking, payment return and file transfer while connected.
3. On-device, check the mobile hero plays when permitted and stays still with reduced motion, data saving or blocked autoplay. Confirm Play/Pause works and background playback stops.
4. Switch offline on a public page and on a private page. The public fallback must clearly require reconnection. No stale private content, booking success or payment confirmation should appear.

## Future native App Store work

Create a separate signed iOS project and distribution setup, then test and submit it through TestFlight/App Store Connect. Choose useful native client workflows such as project progress, secure file delivery, audio review and session reminders, and implement them before submission. Apple guideline 4.2 requires utility beyond a repackaged marketing website. Home Screen installation does not satisfy this native submission step.

Review every purchase type before implementing native checkout. Apple's rules distinguish qualifying real-time services between two individuals and physical/out-of-app services from in-app digital features. Digital software licences and content need their own storefront/payment assessment; do not assume the website's Stripe checkout is automatically valid inside an iOS app. Confirm current region and entitlement rules when building. Also complete actual account deletion, privacy disclosures, permissions, reviewer access, device testing and App Store metadata where applicable; none is established by adding the PWA foundation.

## Official references

- [Apple: Turn a website into an app in Safari on iPhone](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27) explains Share → Add to Home Screen and Open as Web App.
- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) — 4.2 (minimum functionality), 3.1.1/3.1.3 (payments), 2.1 (completeness) and 5.1.1 (privacy/account deletion). Recheck at native implementation and submission time.
