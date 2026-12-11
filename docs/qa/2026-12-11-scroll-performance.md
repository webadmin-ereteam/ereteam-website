# Public-site scroll performance — 11 December 2026

The homepage had two continuously animated client-logo tracks (roughly 9,600–9,800 CSS pixels wide) and a hero slideshow that kept advancing outside the viewport. The shared fixed navigation also blurred scrolling content by 24px and subscribed to scroll on every route. A consistent freeze was not reproduced in the initial Chrome sample, so these are verified sources of unnecessary rendering work rather than a device-independent diagnosis.

## Changes

- Pause the hero timer and logo tracks outside the viewport, while the document is hidden, or when reduced motion is requested. Preserve carousel controls and hover/focus pauses.
- Keep the logo markup server-rendered inside a small client visibility boundary. Fix logo-cell widths at 192px so lazy image loads cannot change the track geometry; contain its layout and painting.
- Use the existing paper color as an opaque navigation background, removing backdrop blur. Subscribe to scroll only on the two home routes and update React state only when crossing the 24px threshold.

## Local verification

- Production build, lint and `npm test` passed: 154 unit tests, 8 survey tests, 47 Spark chat scenarios and 6 legacy mapping tests.
- Chrome scroll checks at 1440px and 375px: `/`, `/tr`, finance services, Obserian, success stories, partners and the rolling-forecast guide. No horizontal overflow; each page retained one h1. Home samples had no frames over 50ms and a p95 frame interval around 18ms.
- One initial desktop Obserian sample contained a 218ms frame during page startup. A targeted five-second check after loading had no long tasks or frames over 50ms; p95 was 17.6ms. This does not establish cold-load performance on every device.
- Confirmed both logo tracks pause offscreen, run onscreen and retain fixed cell widths. Confirmed the offscreen hero remains unchanged beyond its 7.5-second interval.
- Turkish mobile navigation opened and closed; scrolling was unlocked after closing.

These are desktop Chrome measurements with mobile viewport emulation, not physical iOS/Safari measurements. No database, CRM, public copy or assistant behavior was changed.

## Release

Use the established intended-files commit on GitHub `main`, followed by Git-triggered Vercel production and a live check. No preview or direct deployment.
