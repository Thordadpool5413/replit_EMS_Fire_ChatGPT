---
name: Browser regression checks
description: Browser automation constraints and conventions for the EMS territory app.
---

Server-rendered component tests run through `tsx` can require an explicit React import in each JSX-bearing component, even when Vite renders the same components correctly.

**Why:** The test runner's JSX runtime can differ from Vite's automatic runtime; adding a rendered regression exposed `React is not defined` in previously browser-only components.

**How to apply:** When extending server-rendered regressions, ensure the imported component tree has the required JSX runtime bindings. Do not hide the mismatch with a test-global React object.

Select a DevTools target with `type: page` and the intended URL, never the first target.

**Why:** Chromium can list an extension background page before the actual app tab, so navigation and layout polling silently inspect the wrong document.

**How to apply:** Find the explicit `about:blank` page target before navigating a fresh local browser.

Disabling touch emulation does not guarantee a fine pointer. Headless Chromium here can report `pointer: none` at laptop widths.

**Why:** A fine-pointer-only density rule appeared unchanged at 1366px in the rendered audit even though the compact marker was present.

**How to apply:** Inspect `matchMedia` when a media rule seems inactive. Use width for desktop layout contracts that must also work on keyboard-only and hybrid laptops; reserve pointer conditions for actual interaction differences.

Check component-level overflow as well as document width; an ancestor with hidden overflow can clip a source table while the page still passes a horizontal-overflow assertion.

**Why:** A county source table visibly lost columns even though the document's measured width fit the laptop viewport.

**How to apply:** Compare scroll width with client width on the county/source containers, then inspect the loaded screenshot. Do not equate absence of a page scrollbar with readable content.

For compact navigation labels, measure text-range line boxes as well as element overflow, and check the selected font weight after its color transition settles.

**Why:** Arbitrary word wrapping can fit inside a touch target while leaving an unreadable final fragment. Selected weight can also make text wider, and checking animated colors immediately after navigation gives false failures.

**How to apply:** Assert whole-word or intentional line treatment at ordinary and enlarged text sizes in every theme; compare actual text bounds against each button, not just span bounds.

Use the installed Chromium binary with Node's built-in WebSocket and Chrome DevTools Protocol for browser-level layout checks. The workspace has no Playwright or Puppeteer dependency, so keep this harness dependency-free unless the project adopts a browser test framework.

**Why:** Browser testing must run in the Replit environment without adding a browser automation package just to cover a viewport regression.

**How to apply:** Extend the existing profile overflow browser script for similar viewport checks. Return booleans and plain measurements from DevTools evaluations; do not return DOM nodes by value. Compare in-page values inside the evaluation or against measurements returned to Node.

For rem-sized layout invariants, calculate expected geometry from the live root font size and compare the rendered box model, including borders, rather than assuming a fixed pixel size.

**Why:** The app's root font size and box sizing affect measured dimensions, so hard-coded pixel assumptions can fail even when the visible layout has not changed.

**How to apply:** Use `getComputedStyle(document.documentElement).fontSize` for rem conversions and measure both the frame and its rendered image or content.

Run feature-specific profile checks from the app shell and navigate directly to the profile flow instead of waiting for home-map data. Keep route smoke checks and unrelated map readiness out of focused profile failures.

**Why:** A profile layout regression should remain diagnosable even when territory-map services or published routes have unrelated loading problems.

**How to apply:** Give focused profile checks their own mode and wait only for the app shell and profile directory controls they need.

For a focused profile-topic layout check, open the profile directly on that topic instead of visiting another topic and returning first.

**Why:** A sibling-topic round trip can preserve a scroll position beneath sticky profile navigation, making an unrelated viewport look clipped.

**How to apply:** Keep the setup path limited to the topic being measured; test topic switching separately when navigation itself is in scope.

On a fresh browser session, dismiss the opening splash and wait for it to unmount before checking application layout or navigation.

**Why:** The app DOM can exist while the splash hides it; selector presence alone produced zero-sized controls and false missing-navigation failures.

**How to apply:** Click the visible skip/continue control in the test browser, wait for the splash to be removed, then measure or interact with the page. Do not clear site data to bypass the splash.

Avoid repeatedly polling `document.body.innerText` while the full territory app is still rendering.

**Why:** In headless Chromium at desktop width, repeated full-body text reads during initial profile hydration stalled DevTools evaluations, even though a settled page rendered and passed the same content assertions.

**How to apply:** Wait on a small DOM marker or allow the profile to settle, then batch content, scope and overflow assertions into one evaluation.

When selecting a named agency from the card directory, locate its exact heading and click the profile action within that heading's nearest card. Do not match the agency name against broad ancestor text, which can select another card when the ancestor contains multiple results.

**Why:** A broad ancestor can contain a matching agency name elsewhere in the results while the first profile button belongs to a different agency.

**How to apply:** Use exact visible heading text as the anchor for any browser test that opens a named agency from the directory.

For map palette contrast checks, sample the rendered SVG state `fill` values instead of parsing CSS gradient text.

**Why:** Chromium may normalize gradient color syntax when exposing it through the CSSOM, so tests that expect the original hexadecimal strings are brittle.

**How to apply:** Calculate contrast from actual state fills and use the legend's low/high endpoint labels to verify palette direction across responsive widths.

When comparing stylesheet refactors, keep font-face definitions stable and compare
the before/after computed styles synchronously on the same connected elements.

**Why:** Replacing font-face rules can briefly measure fallback-font geometry;
awaiting font readiness between snapshots lets asynchronous agency hydration
replace the elements, producing false geometry and color differences.

**How to apply:** Load fonts before collecting the elements, keep their definitions
outside the swapped stylesheets, and avoid yielding between the two measurements.

When a screen contains multiple native disclosure elements, select the one being tested by its summary label instead of using the first `details` element.

**Why:** County cards added their own disclosures ahead of the existing FEMA boundary/source disclosure, making a first-match selector read the wrong content and wait forever.

**How to apply:** Scope browser assertions to the intended component and use its visible summary text to identify nested or neighboring disclosures.

The full theme-readability run is expensive because it sweeps charts and multiple GIS layers at each viewport. On a constrained run, the DevTools evaluation can time out late in the GIS sweep after the preceding theme, profile, chart, and dialog checks have passed.

**Why:** Repeated full runs at laptop and phone widths reached the GIS layer sweep before hitting the DevTools command timeout; the focused selection checks remained reliable.

**How to apply:** Run one viewport at a time. For GIS, select individual theme/layer/check groups with fresh browser sessions rather than repeating the full sweep under a five-minute shell limit. Run a combined matrix in the background if needed. Distinguish incomplete harness timeouts from specific visual assertion failures; a partial pass is not a complete sweep.

For Letter-print regressions, capture PDFs with Chromium's DevTools print command and verify page size, text, and non-empty pagination. `pdftotext -layout` may interleave text from adjacent table columns, so check print-layout geometry and meaningful content tokens instead of requiring every multi-column cell to extract as one exact phrase.

**Why:** Multi-column PDF extraction order is not a reliable representation of the visual cell boundaries, even when the printed table is intact.

**How to apply:** Use the installed `pdfinfo` and `pdftotext` tools alongside DOM measurements under print media when validating agency brief output.

Compare Google Maps camera coordinates with a small numeric tolerance, not
strict equality, even after moving to an exact latitude/longitude.

**Why:** The live SDK normalizes coordinates and can return floating-point
rounding differences for a correctly centered camera.

**How to apply:** Use tolerance-based assertions for camera centers and distinguish
intentional filter-target moves from unwanted resets during unrelated rerenders.

In Plan mode, a temporary Chromium user-data directory alone does not prevent browser writes to the workspace: ancillary crash-report and NSS certificate stores can still use workspace-backed OS profile locations.

**Why:** Read-only audits were blocked by Chromium writing crash settings and certificate database files outside its requested temporary user-data directory.

**How to apply:** Prefer the platform screenshot tool for read-only planning previews. If a temporary browser harness is necessary, isolate all ancillary OS profile storage under `/tmp` before launching; never treat a blocked launch or an early loading screenshot as a completed layout check.

Enable DevTools focus emulation before verifying React focus-driven previews in a headless browser.

**Why:** A background CDP page can report an SVG path as `activeElement` while `document.hasFocus()` is false and React's focus handler never fires. This can look like a broken preview despite a correctly focused DOM node.

**How to apply:** Use `Emulation.setFocusEmulationEnabled` with `enabled: true` before keyboard/focus assertions. Check actual document focus before changing app code in response to a failed focus test.
