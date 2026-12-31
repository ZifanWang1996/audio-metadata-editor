# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-10 · 原转化任务 orq_r16b5uss1e 的站主已定退款取消政策，待审，不上线。订阅随时申请取消，续费前经 /contact/ 提交，以提交时间为准，停止下次及后续扣款，已付权益保留至期满。核实重复扣款退重复部分；扣款未交付且无法补开则全退该笔。经 /contact/ 提供收据编号及扣款日期。不另设七天无理由保障或额外申请期限，保留法定权利。仅同步定价与条款，保持套餐即将开放、手动上线。 — owner's words: "订阅可随时申请取消；在下次续费前通过 /contact/ 提交取消请求，以提交时间为准，停止下次及后续扣款，本期已付权益保留至到期。已核实的重复扣款退重复部分；已扣款但权益未交付且无法补开，全退该笔费用。申请通过 /contact/ 提供收据编号和扣款日期；仅取消或改变主意不另设七天无理由保障，保留适用法律规定的权利。不加额外申请期限。" (from dijiang:turn_2a8294e863e9482fa491)

## Never do
_(none yet)_

## Product decisions
- 2026-12-10 · orq_r16b5uss1e /terms/ draft: Submit requests at /contact/ with receipt number and charge date. No additional request deadline applies. Cancellation or a change of mind alone has no separate seven-day money-back guarante (from dijiang:turn_2a8294e863e9482fa491)
- 2026-12-10 · orq_r16b5uss1e /terms/ draft: Refund verified duplicate charges in part (the duplicate amount); refund the charge in full if paid benefits were not delivered and cannot be restored. (from dijiang:turn_2a8294e863e9482fa491)
- 2026-12-10 · orq_r16b5uss1e /terms/ draft: Cancel anytime at /contact/. Requests submitted before renewal stop that renewal and subsequent charges, based on submission time. Paid access continues until the current paid term ends. (from dijiang:turn_2a8294e863e9482fa491)
- 2026-12-10 · 原任务 orq_r16b5uss1e 待审 /terms/ 退款条款 (from dijiang:turn_2a8294e863e9482fa491)
- 2026-12-10 · 原任务 orq_r16b5uss1e 待审 /terms/ 取消条款 (from dijiang:turn_2a8294e863e9482fa491)
- 2026-12-10 · 原任务 orq_r16b5uss1e 待审 /pricing/ 报价旁：Cancel anytime via the Contact page before renewal to stop future charges. Paid access continues until the current term ends. Verified duplicate charges and charges for undelivered ben (from dijiang:turn_2a8294e863e9482fa491)
- 2026-12-10 · 待审变更（仅原任务 orq_r16b5uss1e，未写入正式契约或页面）：拟新增 cancellation_policy 与 refund_policy（候选字段，非现有字段）。/pricing/ 报价旁英文稿：Cancel anytime via /contact/. Requests submitted before your next renewal stop that renewal and all subsequent cha (from dijiang:turn_2a8294e863e9482fa491)
- 2026-11-29 · Maker chose build: Render the source filename next to each read-back-verified download and include it in the link's accessible name; verify single example and multi-track receipts — why: QA reproduced a real receipt defect after successful independent MP3 read-back, and found static pricing markup on the judged revision. The same preview returns payment_not_connected, google_auth_not_configured and portal_not_connected, so (from run_633b1503-529)
- 2026-11-29 · Maker chose build: Mount working visible [data-capability=reuse] and [data-capability=missing] on / with tool-spec labels, selectors and outputs. After a successful free download, — why: Latest QA confirms missing controls in both engines and on the actual pricing page, not merely missing credentials. The approved pricing contract explicitly has public_sales=true and requires genuine month/year checkout; free-first means no (from run_7bd4f802-979)

## Open issues
- 2026-12-10 · QA keeps finding: route-1:jtbd-e2e-failed:edit,reuse,missing:missing:sample:absent-artist:tool_primary_action_wait_failed:surface=present,state=unknown,action=missing;visibility=visible:Waiting failed: 5000ms exceeded —  — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_bb42c152-483-infra-qa)
- 2026-12-01 · QA keeps finding: real-use-run:reuse: no tool surface [data-capability="reuse"] on /, in Chromium — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_b82e7d7d-013-infra-qa)
- 2026-11-29 · QA keeps finding: product-readiness: runtime requires billing but no data-shipsite-checkout control was exported — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_c412ba3a-49d-infra-qa)
- 2026-11-29 · QA keeps finding [page.pricing.job]: qa-agent:/pricing/: [launch payment] [done D04] Selecting a billing interval changes the Organizer price but offers no path into checkout or sign-in. The Organizer card is hard-coded  — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_633b1503-529)
- 2026-11-28 · The album-copy acceptance sample must wait until Save tagged copies is enabled after the tag preview loads. — why: The sample clicks during asynchronous MP3 reading; waiting for readiness passes every original assertion, and enabling Save earlier would bypass the preview. (from run_7894bd8f-c39)

## Lessons
- 2026-12-28 · 站主本机回归基准（ver_bd8ec0b2-3b5，非平台质检回执）：普通及 GPC 模式均可修改 MP3 专辑名并下载，25076 字节音频帧校验一致；触控同意、撤回、重开维持拒绝均通过。 (from dijiang:turn_2e4bde65815c4ba99b57)
- 2026-12-27 · Keep Room.mp3 acceptance input a real tagless MP3 between 1024 and 32768 bytes. — why: Link replaces smaller uploads with WAV; format rejection kept export disabled. The 25077-byte tone passes local tool checks. (from run_59638641-0cb)
- 2026-11-29 · Verify Organizer in two states: no purchase or account entry points while disconnected, real checkout preserving the selected interval when connected; free MP3 export stays accountless in both. — why: Hard-coded Coming soon removed the buyer path, while unconditional commerce links exposed unavailable routes. (from run_633b1503-529)
- 2026-11-28 · 手机选曲框紧跟标题，长导语放在选择键后。 — why: 390×844 实测原稿的选择键顶边在 497px，超过屏幕中点；成品须测到 320px 以内。 (from run_f7f4d07f-b59-design)
