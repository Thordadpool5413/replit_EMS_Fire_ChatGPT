# Mobile opening intro regressions

Run from the workspace root:

```sh
pnpm test:opening-splash
# Equivalent package command:
pnpm --filter @workspace/ems-territory-intelligence test:opening-splash
```

## Requirements and isolation

- Node 24+, the workspace's installed packages, and Chromium (`CHROMIUM_PATH`
  may override the executable).
- The supplied portrait upload at
  `attached_assets/create_a_splash_screen_91f300d1_1080p_1795984707417.mp4`.
  If that upload is not present in a checkout, provide the same portrait file
  locally and set `INTRO_TEST_MEDIA=/absolute/path/to/portrait.mp4`.
  Missing media fails the suite rather than silently skipping playback.
- No development app, API workflow, account, database, secrets, App Storage,
  or production connection is needed.

The runner builds a separate fixture with the real `OpeningSplash` component,
stylesheet, and policy. It does not import the application shell or any data
services. A random-port loopback server exposes only the fixture's built files
and a fixed local video URL. A fresh temporary Chromium profile isolates
session storage. Content security policy blocks data connections, and the
runner rejects unexpected request paths. All browser processes, open stalled
connections, and temporary files are cleaned up on success or failure.

The fixture is outside the application's production entry graph. Screenshots
and the machine-readable `results.json` go to the already-ignored
`generated-artifacts/opening-splash-regressions/`, not Git or the deployed app.
The supplied multi-megabyte video is not duplicated or added to Git.

## Automated matrix

Each of these eight checks runs in both **browser** and **standalone-signal**
mode (16 checks):

1. iPhone-sized 390 × 844 portrait → 844 × 390 landscape → portrait. The same
   mobile video element survives rotation without a second play call. The
   overlay fills the viewport; the full video is contained rather than cropped;
   Skip stays visible, focused, and at least 44 pixels tall. A touch on Skip
   reveals the fixture workspace and restores both prior scroll styles.
2. Same-tab return and a completed reload do not replay the intro or call
   `play()`, using the real session key.
3. A rejected `play()` promise (`NotAllowedError`) immediately releases the
   workspace instead of waiting for the startup timer.
4. An actual pending HTTP video request with no response headers releases the
   workspace at the five-second startup deadline.
5. A simulated `playing` event cancels the startup timer, but a subsequent stall
   still releases the workspace at the fifteen-second hard deadline.
6. Reduced motion before mounting skips the intro, playback, and video request.
7. Enabling reduced motion during the intro dismisses it and restores scrolling.
8. The supplied portrait MP4 really decodes with portrait dimensions, plays
   inline, and emits `ended`; dismissal must not be an error or timer fallback.

All dismissal paths except initial reduced-motion bypass assert the session
marker is set. Initial reduced-motion bypass must not mark the intro as seen.
Failure scenarios deliberately replace `play()`; the final playback scenario
uses Chromium's native media implementation and local byte-range responses.
The runner imports the existing range parser, but does not exercise the
production Express branding route or its storage adapter.

## Limits: not Safari or installed-PWA certification

Chromium receives an iPhone Safari user-agent string, touch/coarse-pointer
emulation, physical screen dimensions, viewport dimensions, and orientation.
The fixture simulates `navigator.standalone` and the browser/standalone
`display-mode` queries. Changing those signals does **not** turn Chromium into
WebKit or install a home-screen application.

No real iPhone, Safari engine, iOS installation, native browser toolbar,
nonzero hardware safe-area inset, or iOS low-power autoplay policy is verified
by this suite. Native autoplay success is enabled for the real-media check;
denial is separately injected. The real-media check serves the supplied
original portrait upload, not the production storage object or transcoded
delivery. Existing policy/range unit tests remain complementary checks.

For an actual device pass, record the iPhone model, iOS/Safari version, browser
or installed launch mode, orientation, and outcome for:

- Cold portrait and landscape launches, rotation while playing, and visible
  Skip around the notch/home indicator and expanding/collapsing browser chrome.
- Low Power Mode/autoplay denial, throttled or stalled media, and offline launch.
- System Reduce Motion before launch and while playing.
- Touch Skip and natural completion, then reload/navigation in the same session.
- VoiceOver access to Skip and the revealed workspace.

Only report a real-device pass when that hardware/browser is actually available.
