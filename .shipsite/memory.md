# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-11-29 · Maker chose build: Render the source filename next to each read-back-verified download and include it in the link's accessible name; verify single example and multi-track receipts — why: QA reproduced a real receipt defect after successful independent MP3 read-back, and found static pricing markup on the judged revision. The same preview returns payment_not_connected, google_auth_not_configured and portal_not_connected, so (from run_633b1503-529)
- 2026-11-29 · Maker chose build: Mount working visible [data-capability=reuse] and [data-capability=missing] on / with tool-spec labels, selectors and outputs. After a successful free download, — why: Latest QA confirms missing controls in both engines and on the actual pricing page, not merely missing credentials. The approved pricing contract explicitly has public_sales=true and requires genuine month/year checkout; free-first means no (from run_7bd4f802-979)

## Open issues
- 2026-12-01 · QA keeps finding: real-use-run:reuse: no tool surface [data-capability="reuse"] on /, in Chromium — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_b82e7d7d-013-infra-qa)
- 2026-11-29 · QA keeps finding: product-readiness: runtime requires billing but no data-shipsite-checkout control was exported — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_c412ba3a-49d-infra-qa)
- 2026-11-29 · QA keeps finding [page.pricing.job]: qa-agent:/pricing/: [launch payment] [done D04] Selecting a billing interval changes the Organizer price but offers no path into checkout or sign-in. The Organizer card is hard-coded  — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_633b1503-529)
- 2026-11-28 · The album-copy acceptance sample must wait until Save tagged copies is enabled after the tag preview loads. — why: The sample clicks during asynchronous MP3 reading; waiting for readiness passes every original assertion, and enabling Save earlier would bypass the preview. (from run_7894bd8f-c39)

## Lessons
- 2026-11-29 · Verify Organizer in two states: no purchase or account entry points while disconnected, real checkout preserving the selected interval when connected; free MP3 export stays accountless in both. — why: Hard-coded Coming soon removed the buyer path, while unconditional commerce links exposed unavailable routes. (from run_633b1503-529)
- 2026-11-28 · 手机选曲框紧跟标题，长导语放在选择键后。 — why: 390×844 实测原稿的选择键顶边在 497px，超过屏幕中点；成品须测到 320px 以内。 (from run_f7f4d07f-b59-design)
