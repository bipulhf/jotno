# 02 — UX & Design System

**UX quality is the #1 success criterion for Jotno.** A tired parent at a pharmacy counter, a 60-year-old father with large text settings, and a teenager on a ৳12,000 Android phone must all find it easy. Every screen is designed for a **360 × 800 phone first**, then adapted up. Desktop is a good secondary experience, not the design target.

---

## 1. Design concept: "The family file"

Almost every Bangladeshi family keeps a plastic file folder of prescriptions and reports, one bundle per person. Jotno is that file, made calm and searchable. The logo is that folder.

The one distinctive device of the whole UI is the **member tab**: each family member gets a colour, and every record carries a slim coloured tab on its left edge — like the index tabs on a real file. Scanning a mixed family timeline, you see whose paper is whose before you read anything. Everything else stays quiet, clinical and spacious so this one device carries the identity.

What Jotno is **not**: no gradient washes, no glassmorphism, no stock-photo doctors, no decorative illustrations on working screens, no confetti. Calm, precise, kind.

---

## 2. Design tokens

Implement as CSS variables in `apps/web/src/styles/tokens.css` and expose to Tailwind v4 via `@theme`. Light theme is default; dark theme follows `prefers-color-scheme` and can be set manually (System / Light / Dark) in Settings.

### 2.1 Colour (light)

Refreshed 2026-11-10 (owner's request): near-black ink with pastel accents. `apps/web/src/styles/tokens.css` is the source of truth; the key values:

| Token | Hex | Use |
|---|---|---|
| `--jt-primary` / `--jt-ink` / `--jt-heading` | `#16151B` | **Primary** (pill buttons, active nav), text and headings |
| `--jt-ink-2` | `#5A5963` | Secondary text |
| `--jt-ink-3` | `#7C7B85` | Tertiary text (only on ≥18px or with icons) |
| `--jt-bg` | `#FDFDFE` | App background |
| `--jt-surface` / `--jt-surface-sunken` | `#FFFFFF` / `#F5F5F7` | Cards, sheets / sidebar, wells |
| `--jt-line` / `--jt-line-strong` | `#E4E4E6` / `#8A8992` | Dividers / input borders |
| `--jt-lilac` `--jt-sun` `--jt-peach` `--jt-lime` | `#E3D6FE` `#FBE584` `#FB9167` `#E8F9D5` | Feature panels, tiles, icon chips (text on them: `--jt-on-accent`) |
| `--jt-violet` / `--jt-violet-soft` | `#7E4ED7` / `#F1EAFF` | Focus ring, small accents, tinted surfaces (`--jt-tint`) |
| `--jt-success-ink` / `-bg` | `#006A3A` / `#DAF7E3` | "Normal" lab flag, positive states |
| `--jt-high` / `-bg` | `#C0281F` / `#FFE9E4` | High lab values, destructive actions, allergy chips |
| `--jt-low` / `-bg` | `#1666AA` / `#E6F0FA` | Low lab values |
| `--jt-amber` / `-bg` | `#834B14` / `#FFF0D5` | Needs-check (low AI confidence), warnings |

Dark theme: background `#141318`, surface `#1F1E25`, ink `#ECEBF2`, ink-2 `#B5B4BD`, primary `#ECEBF2` (on-primary `#16151B`), line `#33323B`, deep versions of the pastels; semantic colours lightened to keep ≥ 4.5:1 contrast. `bun run contrast` checks every text/background pair (WCAG AA: 4.5:1 body, 3:1 large text and UI components).

### 2.2 Member tab colours
Assigned in order of member creation, user-changeable on the member profile. Each has a tab colour and a pale background for avatar fallback:

`teal #0F8585`, `coral #D0603F`, `indigo #4C5BB8`, `saffron #C98A0B`, `plum #8D4A8F`, `sky #2B87C4`, `olive #6B7F2A`, `rose #C2416B`, then repeat with a 2-px dashed tab style for members 9–15.

Never rely on colour alone: the tab always sits next to the member's avatar/initials.

### 2.3 Typography

Bangla-first, bilingual.

| Role | Bangla | Latin | Notes |
|---|---|---|---|
| Display / headings | **SolaimanLipi** (Regular 400, Bold 700) | **Hanken Grotesk** (variable, weight 600) | Owner's choice (2026-11-10); headings and body share each script's family |
| Body / UI | **SolaimanLipi** | **Hanken Grotesk** | SolaimanLipi is the Bangla face families already know from newspapers and forms |
| Numbers in data | Bangla digits from SolaimanLipi | Hanken Grotesk with `font-variant-numeric: tabular-nums` | Tables and charts use tabular figures |

- Self-host all fonts (Fontsource packages or files in `public/fonts`), subset where possible, `font-display: swap`, preload the two body fonts. Fonts are part of the offline cache. If a family is unavailable as a package, fall back in this order: Latin → Public Sans; Bangla → Hind Siliguri. Record the choice in `DECISIONS.md`.
- Type scale (mobile, rem at 16px root): `xs 0.8125`, `sm 0.875`, `base 1`, `md 1.125`, `lg 1.3125`, `xl 1.625`, `2xl 2`. Desktop bumps headings one step.
- Bangla text renders visually smaller and needs more vertical room: `:lang(bn)` → body `font-size: 1.0625em`, `line-height: 1.7`; Latin body `line-height: 1.5`. Headings: bn 1.35, en 1.2.
- Minimum rendered text size anywhere: 12 px (13 px for Bangla). Body text never below 16 px.
- Sentence case everywhere. No all-caps labels. No letter-spaced eyebrow labels.
- Respect the OS text-size setting: all sizes in `rem`; layouts must not break at 200% zoom.

### 2.4 Space, radius, elevation
- 4-px base grid. Common: 4, 8, 12, 16, 20, 24, 32, 40, 56.
- Screen side padding: 16 px (phones), 24 px (≥ 768 px), content max-width 720 px for reading screens, 1200 px for dashboards.
- Radius by hierarchy (not one radius everywhere): inputs & chips 10 px; cards 14 px; sheets 20 px (top corners); FAB full circle; images in viewer 0.
- Elevation: cards have a 1-px `--jt-line` border and no shadow. Only floating things get shadow: bottom nav, sheets, FAB, toasts — one shadow token `0 6px 24px -8px rgb(10 79 90 / 0.25)`.

### 2.5 Iconography
Lucide icons, 1.75 px stroke, 24 px in nav and buttons, 20 px inline. Record type icons: prescription `pill`, test report `flask-conical`, imaging `scan`, bill `receipt`, pharmacy `shopping-bag`, vaccination `syringe`, other `file-text`. Icons always paired with text labels in navigation.

### 2.6 Motion
- Durations: 120 ms (press feedback), 200 ms (sheets, toggles), 280 ms (page transitions). Easing `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Motion only answers user actions: sheet slides up, item removed collapses, confirmed record "settles" into the timeline (single 280 ms move). No ambient animations, no staggered entrances.
- `prefers-reduced-motion: reduce` → all transitions become instant fades ≤ 100 ms.
- Page transitions: use the View Transitions API where supported (cross-fade + 8 px slide), no-op otherwise.

---

## 3. Layout & navigation

### 3.1 Mobile (< 768 px)

```
┌──────────────────────────────┐  ← status bar (safe-area-inset-top respected)
│ ◀  Title               ⋮     │  56 px top app bar (title left-aligned)
├──────────────────────────────┤
│                              │
│   scrollable content         │  16 px side padding
│                              │
│                              │
├──────────────────────────────┤
│ Home  Records  (＋)  Ask  Family │  64 px bottom nav + safe-area-inset-bottom
└──────────────────────────────┘
```

- **Bottom nav, 5 items**: Home · Records · ＋ (Add, raised 56 px circle, primary colour) · Ask · Family. Labels always visible. Active item: primary colour icon + label + 3-px top indicator. Badge on Home for "To review" count.
- Bottom nav hides on: full-screen viewer, camera/crop flow, review screen (has its own sticky action bar), chat composer focus (keyboard open), lock screen, onboarding.
- Top app bar: back button on sub-pages, title, max one icon action + overflow menu. Collapses to a compact height on scroll in long lists (Records, Timeline).
- **Settings** lives in Family tab (gear icon top-right) and in the avatar menu on Home.
- Content must never be hidden behind the bottom nav: scroll containers get `padding-bottom: calc(64px + env(safe-area-inset-bottom) + 16px)`.

### 3.2 Tablet (768–1023 px)
Bottom nav becomes a left **navigation rail** (72 px, icons + labels). Add button sits at the top of the rail. Two-pane layouts on Records (list + detail) when landscape.

### 3.3 Desktop (≥ 1024 px)
Left sidebar (240 px): logo, Add button, nav items, member quick filters, Settings at bottom. Content area with two-pane patterns: Records list | record detail; Review: image | fields side by side; Ask: thread list | chat. Bottom sheets become centred dialogs (max 560 px) or right-side panels for record previews.

### 3.4 Overlays
- **Mobile uses bottom sheets** (Vaul drawer) for menus, pickers, confirmations, previews — reachable by thumb, swipe-down to dismiss, drag handle visible, max height 92 vh with internal scroll.
- Full-screen sheets for multi-step flows (add member, share with doctor).
- Confirmation of destructive actions: sheet with plain consequence text, destructive button in `--jt-high`, cancel equally sized. Typed confirmation only for: delete family, delete account, remove profile-only member.
- Never use browser `alert/confirm/prompt`.

---

## 4. Interaction rules (apply to every screen)

1. **Thumb zone first.** Primary actions sit at the bottom of the screen in a sticky action bar (above the keyboard when it is open — use `visualViewport` to keep it visible). Never place the only primary action at the top-right on mobile.
2. **Touch targets ≥ 48 × 48 px** (minimum 44 px for dense lists), ≥ 8 px apart.
3. **One primary action per screen.** Secondary as text buttons or in the overflow menu.
4. **Forms**: single column; labels above fields (never placeholder-only); correct `inputmode`/`type`/`autocomplete` (`tel` + `autocomplete="tel-national"` for phone, `inputmode="numeric"` for PIN/TrxID, `current-password`/`new-password`); validate on blur and on submit, not on every keystroke; error text below the field in `--jt-high` with an icon, phrased as how to fix it; scroll to and focus the first error on submit; never clear a form on error.
5. **Pickers**: dates use a native `<input type="date">` on mobile (localised display beside it) with quick chips (Today, Yesterday); member picker is an avatar strip; select lists ≤ 7 options become segmented chips, more become a searchable sheet.
6. **Feedback**: every tap gives a visible pressed state within 100 ms; saves are optimistic where safe (with rollback + toast on failure); long operations show progress, never a frozen screen; toasts at the bottom above the nav, 4 s, with Undo where an action is reversible (e.g. pausing a reminder, unlinking from an episode).
7. **Loading**: skeletons that match the final layout (not spinners) for lists and cards; spinner only inside buttons during submit (button keeps its width, label changes to "Saving…").
8. **Empty states**: one short sentence of what goes here + one primary action. E.g. Records empty: "Your family's prescriptions and reports will appear here." [Scan your first document].
9. **Errors**: inline, specific, actionable: "Couldn't upload — check your internet. We'll retry automatically." Never "Something went wrong" alone. Every error state has a retry.
10. **Offline**: persistent slim banner under the app bar; network-only buttons disabled with an explanation on tap.
11. **Pull-to-refresh** on Home, Records, Review inbox, Reminders (custom implementation that doesn't fight browser overscroll; disable native via `overscroll-behavior-y: contain`).
12. **Swipe gestures** are shortcuts only (e.g. swipe a reminder to pause); every gesture action is also available via a visible button/menu.
13. **Back behaviour**: Android back button / swipe-back closes the top sheet first, then navigates back. Implement sheet state in the URL (search param) or history entry so back works.
14. **Scroll restoration**: returning to a list restores scroll position and filters.
15. **Haptics**: `navigator.vibrate(10)` on confirm/save success and PIN errors (Android only; respect reduced motion setting as a proxy for "no haptics").
16. **Copy tone**: plain, warm, short; second person; verbs on buttons ("Save record", "Confirm details", "Send link"). The same action keeps the same name across the flow (button "Confirm details" → toast "Details confirmed").
17. **Numbers & units**: medicine strengths and lab values always show units; never truncate a medicine name — wrap it.
18. **Names**: show member display names everywhere (e.g. "Ammu", "Abbu") — never internal ids.

---

## 5. Components (build in `apps/web/src/components/ui` + a living `/dev/ui` route in non-production builds)

Base on shadcn/ui (Radix primitives) restyled with the tokens above; Vaul for drawers; Sonner for toasts.

- **Button**: primary (filled teal-700), secondary (teal outline), ghost, destructive; sizes md (48 px) and sm (40 px); full-width variant for sticky bars; loading state.
- **AppBar**, **BottomNav**, **NavRail**, **Sidebar**.
- **MemberAvatar** (photo or initials on member colour; sizes 24/32/40/56/88) and **MemberStrip** (horizontal scroll picker with "Everyone" option, selected ring).
- **MemberTab**: the 4-px coloured left edge used on RecordCard and timeline rows.
- **RecordCard**: member tab, type icon, title (2 lines max), date, doctor/facility line, chips (episode, private 🔒, needs-check). Variants: compact row, full card.
- **TimelineGroup**: sticky month header ("November 2026" / "নভেম্বর ২০২৬").
- **FileViewer**: swipe pages, pinch/double-tap zoom, full-screen, page dots, download; keyboard arrows on desktop.
- **CaptureFlow**: camera input, CropRotate editor, PageStrip with drag-reorder (dnd-kit, touch-friendly with long-press to drag).
- **ReviewField**: label, value input, confidence state (normal / amber "Please check"), source hint; **MedicineEditor** row (brand, generic, strength, pattern `1+0+1` input with visual morning/noon/night toggles, before/after meal, duration, continue); **LabResultRow** (name, value, unit, range, flag pill).
- **FlagPill**: High (↑, brick), Low (↓, blue), Normal (leaf), Unknown (grey). Text + arrow, not colour only.
- **AllergyChip** (brick tint, ⚠ icon), **ConditionChip**.
- **QuotaMeter** (thin bar + "18 of 20 this month").
- **EmptyState**, **ErrorState**, **OfflineBanner**, **Skeleton** set.
- **Sheet**, **ConfirmSheet**, **TypedConfirmSheet**.
- **PinPad** (3×4 big keys, 64 px, haptic, shows dots).
- **Chart** components (lazy-loaded): LabTrendChart (line + reference band + flagged points), SpendingBars, Sparkline. Every chart has a "Show as table" toggle and an accessible summary sentence.
- **CitationChip** (record type icon + short title + date; opens record preview sheet).
- **InstallPrompt** (Android `beforeinstallprompt`; iOS illustrated steps sheet).
- **LanguageToggle** (বাংলা | English segmented).

---

## 6. Screen specifications

For every screen: mobile layout first, then desktop differences. All copy below is English for readability — provide Bangla in the catalog. Route names are suggestions.

### 6.1 Public & onboarding

**Landing `/`** (SSR, fast): logo, one-line value statement ("Your family's medical file — organized, searchable, and always with you."), a phone-frame showing the real Home screen (static image generated from the app at build time or a hand-built HTML mock), three plain benefit rows (Scan any prescription · Ask in Bangla or English · Reminders for the whole family), privacy statement ("Only your family can see your records."), primary "Create your family file", secondary "Log in", language toggle top-right. Must score ≥ 95 Lighthouse performance on mobile.

**Language** (changed 2026-11-10): no language pick screen. A first visit opens in Bangla; the language toggle on every public page and in Settings switches to English.

**Sign up `/signup`**: name, mobile (with +880 prefix shown as static adornment; accepts 11 digits), password (show/hide, strength hint), email (optional, collapsed under "Add email for password recovery (optional)"), two consent checkboxes (full-sentence labels, links open sheets with the policy text), sticky "Create account". Phone already registered → inline error with "Log in instead" link.

**Login `/login`**: mobile, password, "Forgot password?", sticky "Log in". Lockout message shows remaining minutes.

**Forced password change `/set-password`**: friendly explanation ("For your safety, choose your own password before continuing."), new password + confirm, no other navigation except Log out.

**Forgot / reset password**: as spec §3.10; the reset page validates token on load, shows expired state with a path back.

**Onboarding (after sign-up, 4 short steps, progress dots, each skippable except step 1)**:
1. Family name (prefilled).
2. About you: DOB, sex, blood group (chips), allergies (optional).
3. Add family members: "Who else is in your family?" — quick-add rows with relation chips (Spouse, Father, Mother, Son, Daughter…) + name; each row toggle "Can log in" (then phone field). "I'll do this later".
4. Get the most from Jotno: Install the app (platform-specific), Enable notifications (button triggers permission prompt), → "Go to my family file".

### 6.2 Home `/app`
Order of content (top → bottom):
1. App bar: logo mark + greeting ("Good evening, Bipul" / time-of-day in bn: সুপ্রভাত/শুভ বিকাল/শুভ সন্ধ্যা), avatar menu (Settings, Language, Log out).
2. **MemberStrip** ("Everyone" + each member) — filters the whole Home.
3. Pending invitation card (if any).
4. **To review** card (if drafts exist): "3 documents ready to check" + thumbnails + [Review now]. Processing items show a progress shimmer: "Reading 1 document…".
5. **Today**: upcoming reminders today (next 3) with time, member avatar, medicine; "See all reminders".
6. **Current medicines** (when a single member is selected) or **Coming up** (follow-ups & vaccines due in 14 days).
7. **Recent records** (last 5, RecordCards) + "See all".
8. Quick actions row (only when the user has < 5 records): Scan prescription · Add pharmacy medicine · Ask a question.
9. Plan usage nudge only when ≥ 80% of any quota.

Desktop: two columns — left (review, today, medicines), right (recent records, coming up).

### 6.3 Add flow (＋)
- Sheet with 5 large rows (icon, title, one-line description) — §5.3 of spec. Member strip at the top of the sheet (required selection; default preselected).
- Camera → Crop/Rotate (full screen, dark background for the image area, bottom toolbar: Rotate · Enhance · Retake · ✓ Use page) → Page strip screen (thumbnails grid, + Add page, drag to reorder, type hint chips, member shown at top with "Change", sticky [Upload 3 pages]).
- After upload, return to the previous screen; a top progress pill ("Uploading 2/3…" → "Reading…") persists across navigation; tapping it opens the To review inbox.

### 6.4 To review `/app/review` and Review screen `/app/review/:id`
- Inbox: list grouped by status (Ready to check · Reading · Couldn't read). Each item: thumbnail, member, detected type, uploaded time.
- **Review screen (mobile)**:
  - Top: document image at ~40% height, pinch-zoomable; tap to expand full screen; page dots. A "Hide image" toggle collapses it to a 64 px strip.
  - "Please check these" summary (amber card) listing low-confidence fields as links that scroll to them.
  - Sections per type with ReviewFields. Medicines as editable cards (one per medicine) with matched drug info. Tests as a compact table (name, value+unit, flag) — tap a row to edit in a sheet.
  - Member + date + type always at top of the form (editable).
  - Sticky bottom bar: [Confirm details] (primary, full width) and an overflow (Save without details · Retry reading · Delete).
- **Review (desktop)**: image left (sticky, zoomable), form right.
- After Confirm → follow-up sheets (reminders, episode) as specified; then land on the record detail with a brief "Details confirmed" toast.

### 6.5 Records `/app/records`
- App bar title "Records", search icon (jumps to Ask → Results mode with focus).
- MemberStrip; type filter chips (All, Prescriptions, Tests, Bills, Pharmacy, Vaccines, Other); segmented toggle **Timeline | Episodes**.
- Timeline: month-grouped RecordCards with member tabs; infinite scroll; pull to refresh.
- Episodes: cards with member avatar, title, date range, status pill, record count, total cost; "New episode" button.
- Desktop: list left, detail right (selected record).

### 6.6 Record detail `/app/records/:id`
As spec §5.6. The FileViewer is the hero; under it the summary card; then type sections. Sticky bottom action on mobile only when there's a natural primary (prescription → "Set reminders"; otherwise none). Overflow menu for the rest. Test rows link to the trend chart.

### 6.7 Ask `/app/ask`
- Top segmented toggle **Chat | Results**.
- **Chat empty state**: short intro ("Ask about your family's records in Bangla or English."), 4 suggested question chips personalized (e.g., "আম্মুর সর্বশেষ সুগার কত ছিল?"), medical disclaimer in small text.
- Messages: user bubbles right (teal-50 background), assistant left with no bubble background (full-width readable text, max 680 px), citation chips inline at paragraph ends, inline charts for trends. Streaming with a subtle cursor. "Stop" button while streaming.
- Composer pinned at bottom above keyboard: multiline textarea (auto-grow to 5 lines), send button (48 px). Mic dictation is not required.
- Drawer (☰ in app bar) with threads list, search threads, New chat.
- **Results mode**: search field auto-focused, filter chips row (member, type, date), results list with highlighted snippets; empty query shows recent searches.

### 6.8 Family `/app/family`
- Header: family name, plan pill (Free / Plus), gear → Settings.
- Member cards grid (2 columns on phones): avatar, name, relation, age, "Can log in" or "Profile only", role pill (Owner/Admin). "+ Add member" card.
- Sections below: Spending (this month total + mini bars → Spending page), Doctors & hospitals, Reminders, Shared links.

### 6.9 Member page `/app/family/:memberId`
- Hero: large avatar, name, relation, age, blood group pill, allergy chips (prominent), conditions.
- Tabs (scrollable tab bar, sticky under app bar): **Overview · Records · Medicines · Tests · Vaccines · Spending**.
- Overview: emergency card preview + [Show emergency QR], current medicines, latest abnormal results, upcoming reminders, "Share with a doctor" primary action.
- Edit profile via overflow → full-screen form.

### 6.10 Lab trend `/app/family/:memberId/tests/:testCode`
- Big latest value with unit and flag, date, source link.
- Chart (full width, 240 px tall on mobile), reference band, range presets chips (6M · 1Y · 3Y · All), table toggle. Tap a point → tooltip card with value, date, lab, "Open report".

### 6.11 Spending `/app/spending`
Totals header with period selector, monthly bars, breakdown lists (by member, category, episode), "Claimable" filter + total. All numbers in tabular figures.

### 6.12 Reminders `/app/reminders`
Today / Upcoming / Paused segments. Each item: time, member avatar, title, recipients avatars. Create button → sheet: kind chips → type-specific form → recipients (avatar multi-select) → save. If notification permission isn't granted, a banner at the top with [Enable notifications] (and iOS install guidance if needed). A "Send test notification" button in Settings.

### 6.13 Share with a doctor (full-screen flow)
Step indicator (1 Records · 2 Summary · 3 Link). Step 3 result: big QR (≥ 240 px), link with Copy, Share (Web Share API), expiry text, "Done". Shares list shows status pills (Active · Expired · Revoked).

### 6.14 Emergency card
- In-app view: large-type card, red-accent header "Emergency information", Bangla + English labels.
- QR screen: QR at max size for scanning, brightness hint ("Turn up your screen brightness"), buttons: Download wallpaper, Download wallet card, Turn off public QR, Change QR (rotate).
- Public page `/e/:token`: see spec §10; must render perfectly at 320 px width and print well.

### 6.15 Settings `/app/settings`
Grouped list (iOS-style grouped rows, 56 px):
- Account: name, mobile (read-only), email (+ verify), password.
- Security: app lock, sessions & devices.
- Family: family name, members & roles, reminder times, leave family / transfer ownership / delete family (owner).
- Notifications: permission status, send test, per-kind toggles (medicine, follow-up, vaccine, plan & billing).
- Appearance & language: language, theme (System/Light/Dark; Light by default), text size (Default / Large — scales root font 112.5%).
- Plan & billing: usage meters, upgrade, payment history.
- Data: export, delete account.
- About: privacy policy, terms, version, install app.

### 6.16 Lock screen
Full-screen paper background, logo, "Welcome back, {first name}", PinPad, biometric button (auto-prompts once on show if enabled), "Forgot PIN? Log in again".

### 6.17 Admin `/admin`
Desktop-first but must be usable on a phone (tables become stacked cards < 768 px). Same tokens; denser type scale. Left nav: Dashboard, Families, Payments (badge = pending), Plans, Drugs, Lab tests, Vaccines, AI usage, Jobs.

---

## 7. Content & localisation
- All strings in `apps/web/src/i18n/{bn,en}.json` (namespaced keys). ICU message format for plurals and numbers.
- Bangla copy is written natively, not literally translated. Use common colloquial-standard Bangla (e.g., "প্রেসক্রিপশন", "রিপোর্ট", "ওষুধ", "ডাক্তার") — avoid stiff Sanskritised terms.
- Missing translation in dev/test renders `⟦key⟧` so tests catch it.
- Number/date/currency helpers in `packages/shared/src/format.ts`: `formatNumber`, `formatDate`, `formatRelative`, `formatTaka` (`৳১,৪৯০` / `৳1,490`), `toBanglaDigits`, `toLatinDigits`.
- Medicine names, test names, doctor names stay as written (usually English) in both UIs.

---

## 8. Accessibility (WCAG 2.2 AA)
- Contrast as §2.1; focus ring 3 px `--jt-teal-500` with 2 px offset on every interactive element (`:focus-visible`).
- Every page has exactly one `h1` (may be visually the app-bar title); landmarks (`header`, `nav`, `main`).
- Icon-only buttons have `aria-label` in the current language.
- Sheets/dialogs trap focus and restore it on close; `Esc` closes.
- Charts have table alternatives and text summaries.
- Live regions announce: upload progress milestones, extraction ready, form errors, chat answer complete.
- `lang` attribute on `<html>` matches UI language; inline content in the other script gets `lang` too where known.
- Works with TalkBack (Android) — manually reason about reading order; Playwright checks role/name coverage.
- Large-text setting (§6.15) and 200% browser zoom must not cause horizontal scrolling or overlapping.

---

## 9. Performance budgets (mid-range Android, 4G "Fast 3G" throttling in Lighthouse mobile)
- Landing: LCP ≤ 2.0 s, CLS ≤ 0.05, total JS ≤ 90 KB gz.
- App shell after login: interactive ≤ 3 s first load, ≤ 1 s repeat (service worker).
- Initial authenticated route JS ≤ 200 KB gz; charts, crop editor, PDF viewer, QR generator, chat markdown renderer are lazy chunks.
- Lists virtualized beyond 100 items.
- Images: thumbnails (WebP 320 px) in lists; screen-size previews (WebP 1280 px) in viewer; original only on full zoom/download.
- Lighthouse mobile targets: Performance ≥ 85 (app routes), ≥ 95 (landing); Accessibility ≥ 95; Best practices ≥ 95; PWA installability passes.

---

## 10. UX acceptance checklist (run at the end of every phase)
For every screen touched in the phase, at **320, 360, 390 and 768 px** widths, in **Bangla and English**, light and dark:
- [ ] No horizontal scroll; nothing clipped; long Bangla words and long medicine names wrap.
- [ ] Primary action reachable by thumb and visible with the keyboard open.
- [ ] All tap targets ≥ 44 px; text ≥ 12/13 px; body ≥ 16 px.
- [ ] Loading, empty, error and offline states designed and reachable.
- [ ] Back button/gesture behaves as expected with sheets open.
- [ ] Copy is plain, consistent, translated (no `⟦key⟧`), sentence case.
- [ ] axe: zero serious/critical violations.
- [ ] Screenshot reviewed by eye (Claude Code reads the PNGs) and issues fixed — see `06-testing.md` §7.
