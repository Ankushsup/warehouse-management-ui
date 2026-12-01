# AI usage

OpenAI Codex read the assessment, designed the initial API and data model, implemented both applications, wrote the Playwright scenarios and drafted the deployment and documentation. The assessment requirements and submission credentials remain the candidate's responsibility.

Verification used Django system and migration checks, repeat seeding, the Vite production build, and the Playwright JSON reporter against real running services. The initial browser suite found a Chromium revision mismatch in the local cache. Installing the matching browser made the browser workflows executable. A production-mode rerun found a generated password that Django considered too similar to the generated username. The test now generates passwords in a different format. All four tests passed on both the SQLite setup and the local PostgreSQL production-mode setup after these fixes. The stock tests also checked simultaneous loads and unloads and replayed a stale unload after replacing its pallet. The admin test verified that a reset password invalidates the original token.

The repository READMEs record actual test results and hosting status. Cloud provisioning and public HTTPS verification require a configured hosting account. Physical shuttle behavior is outside the assessment scope.
