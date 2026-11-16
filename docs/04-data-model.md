# 04 — Data Model (PostgreSQL + Drizzle)

Conventions: `id uuid primary key default gen_random_uuid()` (UUIDv7 generated in app is fine), `created_at timestamptz default now()`, `updated_at timestamptz` maintained by app. All timestamps UTC; display in Asia/Dhaka (`families.timezone`). BDT amounts are stored as `numeric(12,2)` (never floats). Enums as Postgres enums. Extensions: `vector`, `pg_trgm`, `pgcrypto`, `unaccent`.

Columns marked **(denorm)** are copied from the parent record for filtering and must be updated in the same transaction when the source changes (member move, visibility change, status change).

---

## Identity & families

**users**
| column | type | notes |
|---|---|---|
| id | uuid | |
| phone | text unique not null | E.164 `+8801…` |
| name | text not null | |
| email | citext unique null | |
| email_verified_at | timestamptz null | |
| password_hash | text not null | argon2id |
| must_change_password | bool default false | |
| locale | enum(`bn`,`en`) default `bn` | |
| theme | enum(`system`,`light`,`dark`) default `system` | |
| text_size | enum(`default`,`large`) default `default` | |
| is_platform_admin | bool default false | |
| consent_terms_at, consent_ai_at | timestamptz not null | |
| disabled_at | timestamptz null | family disabled by platform admin |
| notice | jsonb null | one-time notices (e.g. "you were moved to a new family") |

**families**: id, name, owner_user_id → users, plan_code → plans.code (default `free`), plan_expires_at null, timezone default `Asia/Dhaka`, reminder_slots jsonb default `{"morning":"08:00","noon":"14:00","evening":"18:00","night":"21:00"}`, storage_bytes bigint default 0, disabled_at null.

**members**
| column | type | notes |
|---|---|---|
| id | uuid | |
| family_id | uuid → families on delete cascade | |
| user_id | uuid → users unique null | null = profile-only |
| role | enum(`owner`,`admin`,`member`,`profile`) | `profile` iff user_id is null |
| display_name | text | |
| relation | enum(self, spouse, father, mother, son, daughter, brother, sister, grandfather, grandmother, father_in_law, mother_in_law, other) | relative to the owner |
| dob | date null; approx_birth_year int null | |
| sex | enum(male, female, other) null | |
| photo_key | text null | |
| color_index | smallint | member tab colour |
| blood_group | enum(A+,A-,B+,B-,AB+,AB-,O+,O-,unknown) default unknown | |
| height_cm | numeric(5,1) null; weight_kg numeric(5,1) null; body_updated_at date null | |
| allergies | jsonb default `[]` | `[{name, drug_id?, reaction?, severity}]` |
| conditions | jsonb default `[]` | `[{name, since_year?, note?}]` |
| epi_tracking | bool default false | |

**invitations**: id, family_id, invited_by_user_id, invitee_user_id, relation, status enum(pending, accepted, declined, expired, cancelled), expires_at.

**sessions**: id, user_id, token_hash (unique), device_label, user_agent, ip, created_at, last_seen_at, expires_at, revoked_at, app_lock_enabled bool.

**password_resets**, **email_verifications**: id, user_id, token_hash, expires_at, used_at.

**push_subscriptions**: id, user_id, session_id null, endpoint unique, p256dh, auth, user_agent, created_at, last_success_at, failure_count. Delete on 404/410 from push service.

**security_events**: id, user_id, type enum(login_success, login_failed, password_changed, password_reset_by_admin, sessions_revoked, account_deleted, left_family, ...), ip, user_agent, created_at. (Light security trail; not a records audit log.)

---

## Records

**records**
| column | type | notes |
|---|---|---|
| id | uuid | |
| family_id | uuid → families cascade | |
| member_id | uuid → members cascade | |
| type | enum(prescription, test_report, bill, pharmacy_entry, vaccination, other) | |
| status | enum(uploading, processing, needs_review, confirmed, failed, file_only) | |
| visibility | enum(family, private) default family | |
| title | text | |
| record_date | date null | |
| reason | text null | pharmacy entries |
| episode_id | uuid → episodes set null | |
| doctor_id | uuid → doctors set null | |
| facility_id | uuid → facilities set null | |
| source | enum(upload, manual) | |
| type_hint | text null | user hint at upload |
| extraction | jsonb null | raw validated AI output (kept for re-review/debug) |
| extraction_meta | jsonb null | model, tokens, durations, confidences, warnings |
| notes | text null | |
| created_by_user_id | uuid → users set null | |
| confirmed_at, confirmed_by_user_id | | |
| file_bytes | bigint default 0 | sum of all variants (for storage accounting) |

Indexes: `(family_id, member_id, record_date desc)`, `(family_id, status)`, `(episode_id)`.

**record_files**: id, record_id cascade, page_index smallint, original_name text, mime, original_key, preview_key, thumb_key, width, height, bytes_total, sha256. Unique `(record_id, page_index)`.

**episodes**: id, family_id, member_id cascade, title, start_date, end_date null, status enum(ongoing, resolved), notes.

**doctors**: id, family_id, name, name_normalized (lowercase, titles like "Dr./Prof./ডা." stripped), qualifications, specialty, chamber, phone. Trigram index on name_normalized.

**facilities**: id, family_id, name, name_normalized, kind enum(hospital, diagnostic, clinic, pharmacy, other), address.

**prescription_items** (also used for pharmacy entries)
| column | type | notes |
|---|---|---|
| id | uuid | |
| record_id | uuid cascade | |
| family_id, member_id, visibility | (denorm) | |
| drug_id | uuid → drugs null | |
| raw_text | text | as written |
| brand, generic, strength, form | text null | form: tablet, capsule, syrup, suspension, injection, drops, cream, ointment, inhaler, sachet, other |
| dose_pattern | text null | normalized `1+0+1`, `½+0+½` stored as `0.5+0+0.5` |
| slots | text[] | derived: `{morning,night}` |
| timing | enum(before_meal, after_meal, with_meal, empty_stomach, bedtime, none) | |
| duration_days | int null | |
| is_continuing | bool default false | |
| instructions | text null | |
| start_date | date | record_date or confirmation date |
| end_date | date null | start + duration − 1; null if continuing |
| stopped_on | date null | user marked stopped |

**lab_results**
| column | type | notes |
|---|---|---|
| id, record_id cascade | | |
| family_id, member_id, visibility | (denorm) | |
| test_id | uuid → lab_tests null | null = unmapped |
| raw_name | text | |
| panel | text null | e.g. "CBC", "Lipid profile" |
| value_num | numeric null; value_text text null | qualitative results in value_text ("Positive", "Non-reactive") |
| unit_raw | text null | |
| value_canonical | numeric null; unit_canonical text null | after conversion |
| ref_low, ref_high | numeric null (canonical units) | |
| ref_text | text null | |
| flag | enum(low, normal, high, abnormal, unknown) | |
| measured_on | date | record_date |
| imaging_findings | text null | for X-ray/USG/ECG/CT/MRI style reports (one row with raw_name = modality) |

Index `(member_id, test_id, measured_on)`.

**bills**: record_id pk/cascade, family_id/member_id/visibility (denorm), vendor, total_amount numeric(12,2), category enum(consultation, tests, medicine, hospital, other) (dominant category), claim_status enum(none, claimable, claimed, reimbursed) default none, reimbursed_amount numeric null, bill_date date.
**bill_items**: id, record_id cascade, description, category, amount numeric(12,2).

**follow_ups**: id, record_id cascade, member_id, family_id, due_date, note, reminder_id null.

**vaccinations**: id, member_id cascade, family_id, vaccine_code text, vaccine_name text, dose_number smallint, given_on date, place text null, record_id null, schedule_item_id null, next_due_on date null.

---

## Reference data (seeded; editable in admin)

**drugs**: id, brand_name, generic_name, strength, form, manufacturer null, aliases text[] (incl. Bangla spellings), verified bool, source text (`drugx`, `admin`, `csv-import`; older data `dgda`, `sample-unverified`), registration_no null (DGDA only), external_id null unique (DrugX brand id), generic_ref → drug_generics null, unit_price numeric null (BDT per unit), package_info text null, in_production bool null. Indexes: trigram on `brand_name`, `generic_name`, GIN on aliases, (first letter, length) of `brand_name` for close matching, unique `external_id`. Production and dev load the DrugX dataset (`bun run db:import:drugs:drugx <csv>`, see DECISIONS 2026-11-10); tests use `docs/seed/drugs-bd-sample.csv`; the admin CSV importer accepts the sample's columns.

**drug_generics**: id, external_id unique (DrugX generic id), name, therapeutic_class null, sections jsonb `[{title, body}]` (monograph in source order: indications, dosage, side effects, …), monograph_url null, created_at, updated_at. One row per generic, shared by all its brands.

**lab_tests**: id, code (slug, unique), name_en, name_bn, category, aliases text[], canonical_unit, conversions jsonb `[{from: "mg/dL", factor: 0.0555, offset: 0}]` (value_canonical = value × factor + offset), value_type enum(numeric, qualitative). Seed from `docs/seed/lab-tests.json`.

**vaccine_schedule_items**: id, program (`BD_EPI`), vaccine_code, dose_number, label_en, label_bn, due_age_days, notes. Seed from `docs/seed/bd-epi-schedule.json`.

---

## Reminders & notifications

**reminders**: id, family_id, member_id cascade, kind enum(medicine, follow_up, vaccine, custom), title, body, prescription_item_id null cascade, follow_up_id null, vaccination_schedule_item_id null, schedule jsonb, active bool, paused_until timestamptz null, created_by_user_id.

`schedule` shapes:
- `{ "type": "slots", "slots": ["morning","night"], "start": "2026-11-09", "end": "2026-11-15" | null }` (times resolved from `families.reminder_slots` at send time)
- `{ "type": "once", "at": "2026-12-01T09:00:00+06:00" }`
- `{ "type": "repeat", "every": "day"|"week"|"month", "time": "09:00", "start": "...", "end": null }`

**reminder_recipients**: reminder_id, user_id (pk both).
**reminder_deliveries**: id, reminder_id, scheduled_for timestamptz, sent_at, status enum(sent, failed, skipped), unique `(reminder_id, scheduled_for)` — idempotency.
**push_sink** (tests only, created always but only written when `PUSH_MODE=sink`): id, user_id, payload jsonb, created_at.

---

## Search & chat

**search_chunks**: id, record_id cascade, family_id, member_id, visibility, status (denorm; only confirmed/file_only rows are indexed), record_type, record_date, chunk_index, content text, tsv tsvector (generated, `simple` config over `unaccent(content)`), embedding vector(1536). Indexes: GIN(tsv), GIN(content gin_trgm_ops), HNSW(embedding vector_cosine_ops), btree(family_id).

**chat_threads**: id, user_id cascade, family_id, title, answering_since null (set while an answer is being written), stop_requested_at null (the person tapped Stop), created_at, updated_at.
**chat_messages**: id, thread_id cascade, role enum(user, assistant), content text, citations jsonb (`[{recordId, label}]`), charts jsonb, usage jsonb, created_at.
On member move / record deletion, citations to inaccessible records render as "Record no longer available".

---

## Sharing & emergency

**shares**: id, family_id, member_id, created_by_user_id, token_hash unique, record_ids uuid[], include_summary bool, summary_md text null, summary_status enum(pending, ready, failed, none), expires_at, revoked_at, view_count int, last_viewed_at.

**emergency_cards**: member_id pk cascade, public_enabled bool default false, public_token text unique, contacts jsonb `[{name, relation, phone}]`, note text, show_photo bool, medicines_override jsonb null, updated_at.

---

## Plans, usage, payments, admin

**plans**: code pk (`free`, `plus`), name_en, name_bn, limits jsonb `{members, ai_uploads_month, ai_questions_month, storage_mb}`, price_month_bdt, price_year_bdt, active.

**usage_counters**: family_id, period char(7) `YYYY-MM` (Asia/Dhaka), ai_uploads int, ai_questions int — pk (family_id, period). Increment with `INSERT … ON CONFLICT DO UPDATE` + check in the same statement (`WHERE ai_uploads < limit`) to stay atomic.

**payment_requests**: id, family_id, submitted_by_user_id, plan_code, period enum(month, year), amount_bdt numeric, trx_id text unique (uppercase), sender_phone, status enum(pending, approved, rejected), admin_note, reviewed_by, reviewed_at, created_at.

**ai_usage_log**: id, family_id null, user_id null, purpose enum(extraction, embedding, query_parse, chat, share_summary, eval), provider, model, input_tokens, output_tokens, cached_tokens, est_cost_usd numeric(10,5), created_at. (No content.)

**ai_model_prices**: model pk, input_per_mtok_usd, output_per_mtok_usd, cached_input_per_mtok_usd null (price of input read from the provider's prompt cache; null = the input price), updated_at (admin-editable; used for estimates).

**app_settings**: key pk, value jsonb (`bkash_number`, `grace_days`, `support_contact`, …).

**exports**: id, user_id, scope enum(self, family), status enum(queued, building, ready, failed, expired), storage_key, bytes, expires_at.

**jobs**: id, type, payload jsonb, priority smallint default 5, status enum(queued, running, done, failed), run_at, attempts, max_attempts default 3, locked_at, locked_by, last_error, created_at, finished_at. Index `(status, run_at, priority)`.

**idempotency_keys**: key, user_id, response jsonb, created_at (pk key+user_id).

---

## Data lifecycle rules
- Deleting a record deletes its files (objects deleted by a `cleanup` job after the DB transaction commits), derived rows (cascade), search chunks, and decrements `storage_bytes`.
- Member move (`01-product-spec.md` §3.8): in one transaction create new family, update `members.family_id`, and update `family_id` on records, episodes, prescription_items, lab_results, bills, follow_ups, vaccinations, search_chunks, emergency_cards (n/a — keyed by member), reminders of that member (recipients reset to the member's own user), recompute `storage_bytes` for both families; doctors/facilities referenced by moved records are **copied** into the new family and records re-pointed. Revoke shares created by the moving user in the old family. Chat threads' `family_id` updated.
- Every migration is generated by drizzle-kit and committed; never edit an applied migration.
