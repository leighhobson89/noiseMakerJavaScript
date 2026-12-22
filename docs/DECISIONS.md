# Decision record

Recorded 2026-12-22. These choices implement Leigh's direction; new requirements may revise them explicitly.

| Decision | Reason | Consequence / revisit trigger |
| --- | --- | --- |
| Keep engine choice on the main screen | Leigh wants to switch during use | Engine and trigger mode are independent; playing switches cancel/restart; waiting switches preserve the wait |
| Optional three-step startup wizard | Leigh requests short editable setup with shortcuts | Every step can be skipped; valid settings apply before mode activation; reopening setup stops active work |
| Separate mode Start from Play now | Timer/listening should activate immediately after setup without an initial sound | `start()` arms countdown/input; `play()` starts an immediate sound session |
| Seven shared-token themes with live preview | Leigh requests Fire/Earth/Forest/Ice/Light/Dark/Terminal | Main controls, status, focus, background, and font change together; active run is preserved |
| Use 95% of screen width and compact shared rows | Leigh requested no scrolling on the current device | Verified at 1280×720 in Timer/Listen; narrow screens retain natural scrolling instead of clipped controls |
| Leigh supplies SFX; stable filenames | Requested drop-in files when ready | Missing files are expected/recoverable; no fabricated pack; catalog and guide stay synchronized |
| Separate one-shot and continuous tool models | Dogs/hammer vary discrete events; tools sustain | Share cancellation/transport ownership while retaining family-specific sequencing |
| Start with HTML media playback | Browser support without a new dependency/framework | Joins are not sample-accurate; move to Web Audio when pack listening demonstrates the need |
| DOM-independent controller and cancellable input/player | Original globals/rendering/timers obscured resource ownership | Clock/media/random injection supports race tests; UI remains a consumer |
| Relative RMS×500 input, capped at 100, and bounded fixed-time history | Leigh requested 50% less sensitivity than the previous RMS×1000 scale | Thresholds remain on the displayed 0–100 scale; this is not physical calibration |
| Stop on hidden/page exit; explicit restart | Prevent background sound/capture and surprise resume | Background playback is not supported; revise only for explicit device requirements |
| In-memory settings for now | Inherited save/load is broken; persistence is a separate slice | Reload resets values; versioned presets come later |
| Durable native project and runtime asset allow-list | Original build deleted Android and copied unrelated files | Build tests protect preservation/exclusion; native setup stays separate |
| Retain disconnected legacy files temporarily | Preserve reference without claiming broken features work | Decide removal/migration during dependency/localization cleanup |
| Orchestrator, bounded developers, independent review | Leigh requests multi-agent development | Exclusive files and evidence-based handoffs; small tasks can remain single-agent |
