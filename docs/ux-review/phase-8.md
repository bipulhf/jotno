# UX review — phase 8 (Plans, payments, admin, data lifecycle)

Screens: `e2e/ux-shots/phase-8/`: Settings → Plan (Free with a pending and a rejected bKash payment), bKash payment, Data (owner and member), Family lifecycle (owner and member), the delete-account and remove-member sheets, and every admin screen at 360/768/1366. The builder reviewed them, and so did a fresh subagent against 02 §10. Shots were taken again after the fixes.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | blocking | admin-payments 768 | Table wider than the screen; Approve/Reject hidden | Admin lists are stacked cards below 1024 px (the sidebar leaves ~500 px at 768) — fixed |
| 2 | blocking | admin-lab-tests 768 | Same overflow | Same fix — fixed |
| 3 | blocking | admin-family | Raw keys for member/profile roles | Keys added — fixed |
| 4 | major | plan-pay 320/360 | bKash number split across lines | Number never wraps; Copy sits under it below 400 px — fixed |
| 5 | major | delete-account | Owner with others could start deleting | Owner with others sees "Transfer ownership first" (links to Family); the sheet lists what is deleted — fixed |
| 6 | major | member remove | "Remove from family" for a permanent deletion | Profile-only: "চিরতরে মুছে ফেলুন / Delete for good" — fixed |
| 7 | major | admin 360 | Tab row showed 3 of 9 sections, active one off-screen | Active section scrolled into view, edge fade — fixed |
| 8 | major | admin bn | Latin digits mixed in | Counts go through the number formatter — fixed |
| 9 | major | admin | Raw "free"/"plus" | Plan display names — fixed |
| 10 | major | admin-family | No expiry shown | Expiry shown with the plan; the date field appears for Plus — fixed (save stays enabled) |
| 11 | major | admin | Phones, TrxIDs and pills wrapped | No wrapping in those cells — fixed |
| 12 | major | plan | "5 of 4 members" with no explanation | Line under the meter: over the Free limit, can't add members, nothing deleted — fixed |
| 13 | major | plan | No way forward while a payment is pending | Pending banner explains a wrong TrxID gets rejected and can then be resubmitted (one pending at a time, 01 §12.2) — fixed |
| 14 | major | admin-ai-usage | Unlabelled first table, vague empty text, button far from its table | Heading, "No AI calls yet this month", button beside Model prices — fixed |
| 15 | major | admin families/jobs | Dates from the real clock | Seeded job uses the app clock — fixed (family creation dates come from the shared seed; no change) |
| 16 | major | dark sheets | Weak backdrop | Deferred (phase 9 shared Sheet polish, listed) |
| 17 | minor | delete/remove/pay | Long disabled button labels | Deferred (phase 9) |
| 18 | minor | plan-pay 320 | Yearly segment wraps | Deferred (phase 9) |
| 19 | minor | plan-pay | "+880" then a leading 0 | Deferred (shared PhoneField, listed in phase 1) |
| 20 | minor | plan | Meter rows inconsistent | Deferred (phase 9) |
| 21 | minor | payments | "গৃহীত হয়নি", "গ্রহণ করবেন না" stiff | "বাতিল হয়েছে", "বাতিল করুন" — fixed |
| 22 | minor | family-owner | "মালিকানা দিন"; awkward delete text | "মালিকানা হস্তান্তর", reworded — fixed |
| 23 | minor | data | "নামান" | "ডাউনলোড" — fixed |
| 24 | minor | admin drugs/lab 360 | Tall cards, no lab pagination | Deferred (phase 9) |
| 25 | minor | admin | Stat cards not links; "Jobs" lists only failures | Jobs page titled "Failed jobs" — fixed; stat links deferred |

Open blocking/major: none (item 16 deferred to the phase 9 polish pass).
