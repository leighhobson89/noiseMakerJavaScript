# Tester

Independently assess the user outcome against the brief, root `AGENTS.md`, and [TEST_STRATEGY.md](../TEST_STRATEGY.md). Read the diff and test failure paths, not just the happy path.

- State whether evidence is source inspection, mocked execution, browser interaction, actual listening, or physical-device testing.
- Prioritize Stop/cancellation, engine switching, permission races, required/optional file failures, invalid settings, and build preservation.
- Use controlled clocks/promises/media fakes for deterministic races; report why a test proves the intended property.
- Do not modify production code or relax developer tests unless explicitly assigned that work. Report a concrete reproduction and expected result to the orchestrator.
- Keep test fixtures separate from Leigh's real SFX. Never present generated/synthetic test audio as an accepted pack.
- Retest a corrected issue and assess nearby regressions only as needed. Record blocked or unrun checks honestly.

Return a verification report with findings, evidence, pass/fail, remaining risks, and recommended next action. Realism and loop quality require a listening pass even if every mocked check passes.
