# 01 — Product Specification: Jotno (যত্ন)

> **Jotno** (Bangla: যত্ন, "care") is a mobile-first Progressive Web App where Bangladeshi families store, understand and search their medical records — prescriptions, test reports, bills and pharmacy medicines — and ask questions about them in plain Bangla or English.

This document is the source of truth for **what** to build. `02-ux-design.md` defines **how it looks and feels**, `03-architecture.md` / `04-data-model.md` / `05-ai-pipeline.md` define **how it works**, `06-testing.md` defines **how it is verified**, `07-phases.md` defines **build order**.

If two documents disagree, priority is: this file > 02 > 05 > 04 > 03 > 07. Record any conflict you resolve in `DECISIONS.md`.

---

## 1. Product goals

1. **Nothing gets lost.** Every paper a family receives from a doctor, lab, hospital or pharmacy can be captured in under 30 seconds on a phone.
2. **Records become data.** AI reads printed and handwritten documents (Bangla and English), the user reviews and confirms, and the result becomes structured: medicines, test values, doctors, costs.
3. **Ask anything.** "আব্বুর শেষ ECG রিপোর্টটা দেখাও", "How has my HbA1c changed since 2024?", "আম্মু গতবার বুকে ইনফেকশনে কোন অ্যান্টিবায়োটিক খেয়েছিল?" — answered with citations to the exact records.
4. **Care for each other.** Reminders for medicines, follow-ups and vaccines can notify the patient and chosen family members.
5. **Excellent mobile UX.** The app must feel like a native app on a mid-range Android phone on 4G. UX quality is the primary success criterion — see `02-ux-design.md`.

### Non-goals (do not build)
- Telemedicine, doctor booking, chat with doctors, pharmacy ordering.
- Diagnosis or treatment recommendations.
- Integration with hospital systems.
- Native iOS/Android apps (PWA only).
- Dose-taken logging / adherence tracking (explicitly not wanted).
- SMS sending of any kind (no OTP, no SMS reminders).
- Trash/restore (deletes are permanent after confirmation).
- Full audit log of record views.

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **User** | A login account, identified by a Bangladeshi mobile number. |
| **Family** | A household group. Every user belongs to exactly one family. Max 15 members (plan-limited). |
| **Member** | A person inside a family. A member may have a linked user (can log in) or be **profile-only** (child, elderly parent) managed by admins. |
| **Owner** | The member who created the family. Exactly one per family. |
| **Admin** | A member with a login who can manage the family. The owner is always an admin. |
| **Record** | One medical document or entry (prescription, test report, bill, pharmacy entry, vaccination, other). May contain multiple files/pages. |
| **Episode** | An optional grouping of records for one member's illness ("Ammu's dengue, Aug 2026"). |
| **Draft** | A record whose AI extraction is done but not yet confirmed by a human. |
| **Platform admin** | Bipul (the operator). Manages plans, payments, drug database. **Cannot see any medical record.** |

---

## 3. Users, families and roles

### 3.1 Phone numbers
- Only Bangladeshi mobile numbers for now: accept `01XXXXXXXXX`, `+8801XXXXXXXXX`, `8801XXXXXXXXX`, with spaces/dashes, in **English or Bangla digits** (`০১৭…`).
- Valid operator prefixes: `013, 014, 015, 016, 017, 018, 019`.
- Normalize and store as E.164: `+8801XXXXXXXXX`. Display as `01XXX-XXXXXX` (Bangla digits in Bangla UI).
- Phone is unique across all users.
- There is **no phone ownership verification** (no SMS). Accepted risk; documented in `DECISIONS.md`.

### 3.2 Self sign-up
1. User enters name, mobile number, password (min 8 chars, strength meter, show/hide toggle), optional email.
2. User must tick two required checkboxes: Terms & Privacy Policy, and **AI processing consent** ("My documents will be read by OpenAI and my questions answered by Anthropic Claude to provide the service").
3. A new family is created with the user as **owner**. Family name defaults to "{Name}'s family" / "{নাম}-এর পরিবার" and is editable in onboarding.
4. Self sign-up users choose their own password, so no forced change is needed.

### 3.3 Accounts created by admins
- An admin can add a member **with login** by entering name + mobile number (+ relation, optional DOB/sex).
- The account's initial password **equals the mobile number** (normalized local form `01XXXXXXXXX`).
- `must_change_password = true`: on first login the user sees only the "Set your new password" screen; no other route is reachable (API enforces this too — every endpoint except change-password/logout returns `403 PASSWORD_CHANGE_REQUIRED`).
- The new password must differ from the phone number.
- The admin sees a share helper: "Tell {name}: open jotno.app, log in with {phone}, password is the same number" with a **Copy** and **Share** (Web Share API) button. Bangla and English text.

### 3.4 Adding an existing user to a family
- If the entered number already belongs to a user:
  - If that user is the **only member** of their own family → send an in-app **invitation**. On acceptance, their member profile and all their records move into the inviting family; their old family is deleted.
  - If their family has other members → show "This number already belongs to another family. They must leave that family first."
- Invitations expire after 7 days. Shown on the invitee's Home screen as a card and in Settings → Family.

### 3.5 Profile-only members
- Created with name, relation, optional DOB, sex, photo, blood group etc. No phone required.
- Can be **upgraded to a login** later by an admin adding a mobile number (→ §3.3 flow).

### 3.6 Roles and permissions

| Action | Owner | Admin | Member (login) | Profile-only |
|---|---|---|---|---|
| View family records (non-private) | ✓ | ✓ | ✓ | — |
| Add/edit/delete records for **any** member | ✓ | ✓ | ✗ | — |
| Add/edit/delete **own** records | ✓ | ✓ | ✓ | — |
| Add/edit/delete records of **profile-only** members | ✓ | ✓ | ✗ | — |
| Mark a record private | only own records | only own records | only own records | — |
| Add / remove members | ✓ | ✓ | ✗ | — |
| Promote / demote admins | ✓ | ✗ | ✗ | — |
| Reset a member's password | ✓ | ✓ (not the owner's) | ✗ | — |
| Edit family name / reminder slot times | ✓ | ✓ | ✗ | — |
| Manage plan & payments | ✓ | ✓ | ✗ | — |
| Transfer ownership | ✓ | ✗ | ✗ | — |
| Delete family | ✓ | ✗ | ✗ | — |
| Export | whole family* | whole family* | own records | — |
| Edit own profile (allergies etc.) | ✓ | ✓ | ✓ | — |
| Edit another member's profile | ✓ | ✓ | ✗ | — |
| Create doctor share / emergency card for | anyone | anyone | self | — |

\* Whole-family export excludes other people's private records.

### 3.7 Record privacy
- `visibility = family` (default) or `private`.
- A record can be set to **private only by the member it belongs to**, and only if that member has a login.
- A private record is visible **only to that member's user** — not to admins, not to the owner.
- Private records are excluded, for everyone else, from: lists, timelines, counts, search, AI answers, lab charts, medicine lists, spending totals, episode contents, doctor shares, exports and the emergency card's medicine list.
- An admin cannot see that a private record exists. Spending totals seen by others silently exclude it.
- Storage used by private records still counts toward the family quota (shown only as a total).

### 3.8 Leaving and removal (records travel with the person)
- **Member leaves** (non-owner with login): Settings → Family → Leave family. Confirmation explains: "You will move to a new family of your own. All your records go with you." Their member row, records, episodes, files, profile, emergency card move into a new solo family (they become its owner). Reminders where they are a recipient in the old family are cleaned; doctor shares they created are revoked; chat threads stay with them.
- **Admin removes a login member**: same effect as leaving (they keep their records in a new solo family). The removed user sees a one-time notice on next login.
- **Admin removes a profile-only member**: permanent deletion of the member and all their records after a typed confirmation (type the member's name).
- **Owner** cannot leave. They must first transfer ownership to another admin (Settings → Family → Transfer ownership), or delete the family.
- **Delete family** (owner): typed confirmation (family name). Deletes all members, records, files, users of the family (every login in the family is deleted; their sessions end). Show the full consequence clearly before confirming.

### 3.9 Account deletion
- Any user: Settings → Account → Delete my account. Typed confirmation ("DELETE" / "মুছে ফেলুন").
- Deletes the user, their member row, their records and files, chat history, push subscriptions, sessions.
- Owner must transfer ownership first unless they are the only member (then the family is deleted too).
- Offer "Export my data first" link inside the dialog.

### 3.10 Login, sessions, passwords
- Login: mobile number + password. "Remember this device" is default (30-day sliding session).
- Rate limiting: 5 failed attempts per phone per 15 minutes → locked for 15 minutes with a clear message and the time remaining; also 20 failed attempts per IP per 15 minutes.
- **Forgot password**:
  - If the user has a verified email → email with a reset link (valid 30 minutes, single use).
  - Always show: "Or ask your family admin to reset your password." (Admin reset sets password back to the mobile number with forced change.)
  - Platform admin can also do this from the admin panel (support case).
  - Never reveal whether a number is registered ("If this account has a verified email, we've sent a link.").
- **Email**: optional; adding/changing an email sends a verification link. Unverified emails cannot receive resets.
- **Change password**: requires current password; signs out all other sessions (with a checkbox to keep them, default on = sign out).
- **Sessions & devices** screen: list of active sessions — device label (e.g., "Chrome on Android", "Safari on iPhone"), first seen, last active (relative), "This device" badge. Actions: sign out a session, sign out all others.

### 3.11 App lock
- Optional, per device. Settings → Security → App lock.
- Set a 4–6 digit PIN; optionally enable fingerprint/face unlock (WebAuthn platform authenticator) when the device supports it.
- Lock after the app is in the background for: immediately / 1 min (default) / 5 min / 15 min.
- Lock screen: logo, user's first name, PIN pad (large keys), biometric button. 5 wrong PINs → device is signed out (local data cleared, session revoked).
- "Forgot PIN" → sign out and log in again with password, then set a new PIN.

---

## 4. Members & health profile

Each member has:
- **Basics**: display name, relation to owner (self, spouse, father, mother, son, daughter, brother, sister, grandfather, grandmother, father-in-law, mother-in-law, other), date of birth (or approximate age in years), sex (male / female / other), photo (optional, cropped circle).
- **Body**: blood group (A+, A−, B+, B−, AB+, AB−, O+, O−, unknown), height (cm or ft/in input), weight (kg). Weight history is not tracked (single current value with "updated on" date).
- **Allergies**: list of {name, reaction (optional), severity: mild / moderate / severe}. Drug allergies autocomplete from the drug database.
- **Chronic conditions**: list of {name, since (year, optional), note}. Suggestions list of common conditions (diabetes, hypertension, asthma, thyroid disorder, kidney disease, heart disease…).
- Avatar fallback: initials on a colour derived from the member id (palette in `02-ux-design.md`).

Allergies are shown prominently (red-tinted chip) on the member page, the emergency card, record-review screens when a prescribed medicine's generic matches an allergy (warning banner), and in AI context.

---

## 5. Records

### 5.1 Record types

| Type | Key | Created by | Structured data |
|---|---|---|---|
| Prescription | `prescription` | upload (AI) or manual | doctor, facility, date, complaints/diagnosis, medicines, advised tests, follow-up |
| Test report | `test_report` | upload (AI) or manual | lab/facility, date, tests with values, units, ranges, flags; imaging reports (X-ray, USG, ECG, MRI, CT) as findings/impression text |
| Bill / receipt | `bill` | upload (AI) or manual | vendor, date, items, total, category, claim status |
| Pharmacy medicine | `pharmacy_entry` | manual only | member, medicine(s), date, reason (e.g., fever, cough) — **minimal by design** |
| Vaccination | `vaccination` | from vaccine tracker or manual | vaccine, dose number, date, place |
| Other | `other` | upload or manual | title, date, notes (discharge summaries, certificates, anything else) |

### 5.2 Common record fields
member (required), type, title (auto-generated, editable — e.g. "Prescription · Dr. Rahman · Medicine"), record date, episode (optional), visibility, notes (free text), files (0–20 pages), created by, created at, status.

**Status lifecycle:** `processing` → `needs_review` → `confirmed`. Other states: `failed` (AI failed — user can retry or fill manually), `file_only` (saved without AI, e.g. quota exhausted or user chose "Just save the file"). Only `confirmed` and `file_only` records appear in timelines, search, AI answers, charts, spending. Drafts appear only in the **To review** inbox.

### 5.3 Uploading
Entry point: the centre **＋** button (always visible in the bottom nav) → "Add" sheet:

1. **Scan with camera** (multi-page)
2. **Upload photos or PDF** (multi-select)
3. **Pharmacy medicine** (manual, minimal form)
4. **Enter manually** (prescription / test report / bill / other without a file)
5. **Vaccination dose**

Before any upload: **pick the member** (horizontal avatar strip; defaults to the last member used in this session, else "me"). Member choice is required and shown persistently at the top of the capture flow.

**Camera scan flow**
1. Opens the native camera (`<input type="file" accept="image/*" capture="environment">`).
2. After capture → crop & rotate screen: draggable 4-corner crop (perspective-correct "flatten" is a stretch goal; rectangular crop + rotate is required), rotate 90°, "Enhance" toggle (auto contrast/brightness for paper; on by default).
3. Buttons: **Add page** (repeats capture) / **Done**.
4. Page strip: thumbnails, drag to reorder, tap to re-crop, long-press/× to delete.
5. Optional type hint chips: Prescription · Test report · Bill · Other · "Not sure" (default).
6. **Upload** → returns to where the user was with a toast "Reading your document… we'll let you know when it's ready." The upload continues in the background with a progress indicator in the top app bar.

**Upload photos/PDF**
- Multi-select images and/or PDFs (`accept="image/*,application/pdf"`).
- If more than one image is selected, ask once: "Are these pages of **one document** or **separate documents**?" (two large buttons).
- PDFs are always one document each (up to 20 pages; larger → error with guidance).
- **Bulk mode**: selecting many separate documents creates one draft per document, all for the chosen member, processed in a queue.

**Client-side processing:** images are resized to max 2400 px on the long edge, JPEG quality 0.82, EXIF orientation applied, EXIF metadata stripped (GPS etc.). Max upload size 20 MB per file after compression.

**Quotas:** each document sent to AI counts as **1 AI upload** (regardless of pages). If the monthly AI-upload quota is exhausted, upload still works but the record is saved as `file_only` with a banner offering manual entry or upgrading. Storage quota exhausted → upload blocked with a clear message (what's using space + upgrade path).

### 5.4 AI extraction & review
Full pipeline in `05-ai-pipeline.md`. Product rules:
- Every extracted document must be **reviewed and confirmed by a human** before it becomes a confirmed record.
- **To review** inbox: badge on the Home tab + Home card "3 documents ready to check". Push notification when extraction finishes (to the uploader).
- Review screen shows the document image(s) and the extracted fields side by side (desktop) or stacked with a collapsible, zoomable image (mobile). Low-confidence fields are highlighted (amber) with a ⚠ icon and are listed first in a "Please check these" summary.
- Medicines are matched to the drug database: shows matched brand → generic with strength; user can pick from top-3 suggestions or keep raw text.
- Test results show value, unit, reference range and flag; values outside range are marked high/low.
- If the patient name on the document doesn't fuzzy-match the selected member, show a non-blocking banner: "The name on this document is 'Rahima Begum'. It's saved under 'Ammu'. Change member?"
- If a prescribed medicine's generic matches a member allergy → red warning banner (non-blocking).
- Actions: **Confirm** (primary, sticky bottom), **Save without details** (→ `file_only`), **Retry reading** (re-runs AI; counts as a new AI upload), **Delete**.
- After confirming a prescription: a sheet offers **"Set medicine reminders?"** with the drafted schedule (§8) and **"Add follow-up reminder?"** if a follow-up was found. Both optional; "Not now" is equally prominent.
- After confirming: suggest adding to an existing ongoing episode for that member, or creating one ("Group this into an illness?"). Optional, skippable, one tap.

### 5.5 Manual entries
- **Pharmacy medicine** (minimal): member, medicine name(s) (autocomplete from drug DB; free text allowed; add multiple), date (default today), reason (chips: Fever, Cough, Cold, Headache, Stomach upset, Pain, Allergy, Other + free text). Nothing else. Saved directly as `confirmed`.
- **Manual prescription/test/bill/other**: same forms as the review screen, empty, optional file attach.

### 5.6 Record detail
- Top: file viewer — swipeable pages, pinch-zoom, double-tap zoom, full-screen mode, page indicator "2 / 3". Images load progressively (thumbnail → full).
- Summary card: type icon, title, member avatar, date, doctor/facility, episode chip, privacy chip.
- Type-specific sections (medicines list, tests table with flags + "View trend" link per test, bill items + total + claim status).
- Actions (overflow menu on mobile): Edit details, Add/replace pages, Move to episode, Change member, Make private / Share with family, Share with a doctor, Set reminders (prescriptions), Download original, Delete.

### 5.7 Episodes
- Fields: member, title, start date, end date (optional), status (ongoing / resolved), notes.
- Episode page: timeline of its records, total cost, medicines used, tests done.
- Records can be added from the record detail, from review confirmation, or from the episode page ("Add records" multi-select).
- An episode belongs to one member.

### 5.8 Doctors & facilities directory
- Built automatically from confirmed records (deduplicated by normalized name; user can merge duplicates).
- Doctor: name, qualifications, specialty, chamber/hospital, phone. Facility: name, kind (hospital / diagnostic centre / clinic / pharmacy), address.
- Reachable from Family → "Doctors & hospitals". Each doctor page shows which members saw them and when.

---

## 6. Search & Ask

The **Ask** tab has a segmented toggle at the top: **Chat** | **Results**. The last-used mode is remembered per device.

### 6.1 Results mode (no AI quota)
- Search box + filter chips: member (multi), type (multi), date range (presets: last 30 days, 6 months, 1 year, custom).
- Hybrid ranking (keyword + fuzzy + semantic, see `05-ai-pipeline.md` §6). Works with Bangla, English and transliterated input ("napa", "নাপা").
- Results are record cards with highlighted matching snippets. Infinite scroll.
- Results mode **does not** consume the AI-questions quota.

### 6.2 Chat mode (AI)
- Answers are written by the AI model (OpenAI, the same provider that reads documents) using tools that query only the records this user may see.
- Each answer shows **citation chips** under the relevant sentences; tapping a chip opens the record in a bottom sheet.
- Answers stream token by token.
- Language: reply in the language/script of the question (Bangla script → Bangla; English → English; romanized Bangla "amar sugar koto" → Bangla script).
- Supported question kinds (all must work):
  - Find documents ("Show Abbu's last ECG report")
  - Values & trends ("How has my HbA1c changed since 2024?") — answer includes a small inline trend chart when a lab series is involved
  - Medication history ("What antibiotic did Ammu take last time she had a chest infection?")
  - Costs ("How much did we spend on medicine in 2026?")
  - Health summary ("Summarize Abbu's health")
  - Doctors & facilities ("Which cardiologist did we see last year?")
  - General drug info ("What is Napa Extra for? Side effects?") — clearly labelled as general information, not from their records
  - Drug interaction check ("Can Ammu take this with her current medicines?") — uses her active medicines + allergies; flags serious interactions; always ends with an "ask your doctor or pharmacist" note
- Safety rules: never suggest starting/stopping/changing doses; for emergency symptoms advise calling 999 or going to the nearest hospital immediately; short disclaimer under drug-related answers.
- Threads: chat history saved per user (private to that user). Thread list in a drawer; "New chat" button; threads auto-titled.
- Suggested prompts on an empty chat (personalized with member names, in the UI language).
- Each user question (not follow-up tool calls) counts as **1 AI question** against the family's monthly quota. A quota meter is visible in the chat composer area when ≥ 80% used.

---

## 7. Health tracking

### 7.1 Medicines
Per member, "Medicines" tab:
- **Current**: medicines from confirmed prescriptions whose course is still active (start = record date; end = start + duration; "continue"/চলবে → active until marked stopped) plus pharmacy entries from the last 7 days.
- **Past**: everything else, grouped by generic, with dates and the source record.
- Actions per item: mark as stopped (sets end date today), view source record, set reminder.

### 7.2 Lab value charts
- Per member, "Tests" tab: list of all tests ever recorded (canonical names), each with latest value, flag, date and a sparkline.
- Tap → full chart: line chart over time, reference-range band (from reports; if ranges differ between labs, use the most recent), points coloured by flag, tap a point → source record. Date-range presets. Table view toggle (accessibility).
- Test names from different labs are normalized to one canonical test ("FBS", "Fasting Blood Sugar", "Glucose (Fasting)" → *Fasting blood glucose*) and units converted to one canonical unit (see `05-ai-pipeline.md` §5). Unmapped tests still appear under their raw name.

### 7.3 Spending
"Spending" page (from Family tab and Home card):
- Totals: this month, this year, custom range. Bar chart by month.
- Breakdown by member, by category (Consultation, Tests, Medicine, Hospital, Other), by episode.
- Claim tags on bills: none / claimable / claimed / reimbursed (+ reimbursed amount). Filter "Claimable but not claimed" with total.
- Currency: BDT (৳), formatted per locale.

### 7.4 Vaccinations
- Per member "Vaccines" tab.
- For members under 5 years with a DOB: toggle "Track Bangladesh EPI schedule" → generates the schedule from DOB (`docs/seed/bd-epi-schedule.json`). Each dose: due date, status (done / due / overdue / upcoming). Mark as given (date, place) → creates a `vaccination` record.
- Adults: add any vaccine manually (name, dose, date, place, next due date optional).
- Optional reminder for upcoming doses (§8).

---

## 8. Reminders (push only)

- Kinds: **medicine**, **follow-up**, **vaccine**, **custom**.
- Reminders are always **optional** and never created without the user confirming.
- **Recipients**: a reminder can notify any family members who have a login (multi-select; default = the patient if they have a login, else the creator). Profile-only members can't receive reminders.
- **Medicine reminders**: drafted from a prescription item's dose pattern. Bangladeshi notation `1+0+1` = morning + noon + night slots; `1+1+1`; `0+0+1`; `½+0+½` etc. Family-level slot times (defaults: morning 08:00, noon 14:00, evening 18:00 — used only by four-part patterns like `1+1+1+1`, night 21:00; editable by admins). Before/after meal text included in the notification. Start date = record date (or today if later); end date = start + duration; "continue" = no end date until stopped.
- **Follow-up reminders**: from "come back after 1 month" / "১ মাস পর দেখা করবেন" → reminder at 09:00 one day before and on the day.
- **Vaccine reminders**: 09:00 one day before the due date.
- **Custom**: title, member, date/time, repeat (none / daily / weekly / monthly), recipients.
- Notification content: title "💊 Ammu — Seclo 20 mg", body "1 capsule · before meal · 8:00 AM". Tapping opens the reminder's member medicines page. Action button: "Snooze 15 min" (where supported).
- Reminders page: Today (chronological), Upcoming, Paused; each reminder editable/pausable/deletable.
- Notification permission is requested **contextually** (when the user first creates a reminder or taps "Enable notifications" in onboarding), never on first load.
- iPhone: push works only when installed to the home screen (iOS 16.4+). If on iOS Safari not installed, the reminder creation flow shows an inline "Add Jotno to your Home Screen to get reminders" guide with illustrated steps.
- Plan expiry and payment-approval notices are also push notifications (to owner/admins).

---

## 9. Sharing with a doctor

- From a member page or record detail: **Share with a doctor**.
- Step 1: choose records (preselected: the current record, or the last 6 months of non-private records for that member; episode quick-select).
- Step 2: include AI summary (default on; counts as 1 AI question). The summary is a one-page, doctor-oriented overview: age/sex, allergies, chronic conditions, current medicines, recent abnormal tests, recent episodes — generated in English (doctors in BD generally read English) with the member's name.
- Step 3: choose expiry: 1 hour / 24 hours / 7 days.
- Output: link + QR code (large, for the doctor to scan), Copy / Share buttons.
- The public share page `/s/:token`: no login, `noindex`, clean printable layout, Jotno logo, "Shared by {name} · expires {time}", summary, records list with inline viewers. Files served through short-lived signed URLs only while the share is valid.
- Share management (member page → Shares): list with expiry, view count, last viewed, **Revoke**.
- Expired/revoked link shows a friendly "This link has expired" page.

---

## 10. Emergency card

- Per member: name, age, sex, blood group, allergies, chronic conditions, current medicines (auto from §7.1, editable override), up to 3 emergency contacts (name, relation, phone — tap to call), free-text note ("Has pacemaker"), photo (optional, off by default).
- **Public QR**: toggle on/off. The QR encodes `https://<domain>/e/<token>` (token: 22+ chars, random, unguessable). Rotating the token invalidates old QR codes.
- Public page `/e/:token`: bilingual (Bangla + English side by side), loads fast, high contrast, big text, emergency contacts first with call buttons, `noindex`, no other data, no login. Shows "Information provided by the family; may not be current" with last-updated date.
- Download options: **phone wallpaper** PNG (1080×2340, QR in lower half so it's visible on lock screen), **wallet card** PNG/PDF (85.6 × 54 mm at 300 dpi) — both generated client-side.
- In-app emergency card view available offline (§11).

---

## 11. Offline

- App shell, fonts, icons always available offline.
- **Emergency cards** of all visible members cached on every sync.
- **Recently viewed** records (last 30 opened, including their thumbnails and first-page preview image at screen resolution) are cached.
- Offline banner at top: "You're offline — showing saved information". Actions that need the network are disabled with a tooltip/toast explaining why.
- Uploads made offline are queued (stored in IndexedDB) and sent automatically when back online, with a visible "Waiting for internet (2)" indicator.
- Logging out or app-lock failure wipes all cached data.

---

## 12. Plans, limits and payments

### 12.1 Plans (defaults; all editable by platform admin)

| | Free | Jotno Plus |
|---|---|---|
| Members | 4 | 15 |
| AI document reads / month | 20 | 200 |
| AI questions / month (incl. share summaries) | 30 | 300 |
| Storage | 500 MB | 10 GB |
| Price | ৳0 | ৳149 / month or ৳1,490 / year (placeholder) |

- Months are calendar months in Asia/Dhaka; counters reset at 00:00 on the 1st.
- Usage meters in Settings → Plan, and contextual meters near the action when ≥ 80%.
- At 100%: the specific action is blocked with a friendly sheet explaining the limit, when it resets, and how to upgrade. Nothing else breaks.

### 12.2 Manual bKash payment
1. Owner/admin: Settings → Plan → Upgrade → choose monthly/yearly.
2. Screen shows: amount, the bKash number to **Send Money** to (configurable by platform admin), a "Copy number" button, and short numbered steps (bn/en).
3. User submits: bKash transaction ID (TrxID — 10 alphanumeric chars, validated), sender number, amount.
4. Status: **Pending** (shown on the Plan screen). Duplicate TrxIDs rejected.
5. Platform admin approves → plan active until `max(now, current_expiry) + period`; push notification "Jotno Plus is active until …". Reject → reason shown to the user; push.
6. 7 days and 1 day before expiry: push to owner/admins.
7. On expiry (after 3-day grace): family drops to Free. **No data is deleted.** If over limits: can't add members, uploads blocked if over storage, existing data fully readable and exportable.

---

## 13. Data control
- **Export** (Settings → Data): builds a ZIP asynchronously: one folder per member, original files named `YYYY-MM-DD_type_title.ext`, `records.json` (all structured data), and `index.html` (human-readable offline browser of the export). Push + in-app notification when ready; download link valid 24 hours.
- **Delete account / family**: §3.8, §3.9.

---

## 14. Platform admin panel (`/admin`, platform admins only)
- **Dashboard**: total families, users, active (7d/30d), uploads this month, AI questions this month, estimated AI cost this month (by provider/model), storage total, job queue health (pending, failed).
- **Families**: search by phone/name; family detail shows plan, expiry, member count, usage, storage, created date, payment history. Actions: change plan/expiry manually, reset a user's password (forced change), disable a family (blocks login with message). **No access to records, files or chat.**
- **Payment requests**: queue (pending first), with family, amount, TrxID, sender, submitted time; Approve / Reject (with reason).
- **Plans & pricing**: edit limits and prices; bKash number; grace days.
- **Drug database**: search, add, edit, merge duplicates, mark verified, CSV import (preview + validation report before commit).
- **Lab test catalog**: canonical tests, aliases, units, conversions; "Unmapped test names" list (most frequent raw names seen, anonymized counts only) → map to a canonical test in one click.
- **Vaccine schedule**: edit EPI schedule entries.
- **AI usage**: per-family monthly table (uploads, questions, tokens, estimated cost); model price table (editable).
- **Jobs**: failed jobs list with error, retry button.

---

## 15. Legal & consent
- Pages: Privacy Policy, Terms of Use (bn + en). Claude Code drafts them clearly stating: data stored on Jotno servers and S3-compatible storage; documents processed by OpenAI; questions processed by Anthropic; no selling of data; platform admin cannot view records; how to export/delete. Header note in the source: "DRAFT — review with a lawyer before public launch".
- Medical disclaimer in footer of AI answers, the Ask tab empty state, and Terms: "Jotno organizes your records. It is not a doctor."

---

## 16. Languages
- Full UI in **Bangla (default)** and **English**. Language picker on the first screen and in Settings.
- All UI strings in translation catalogs; no hard-coded strings.
- Bangla UI uses Bangla digits for display of numbers, dates and currency; all inputs accept both digit systems.
- Dates: Bangla UI `৯ নভেম্বর ২০২৬`; English `9 Nov 2026`. Gregorian calendar only.
