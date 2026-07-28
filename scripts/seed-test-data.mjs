// scripts/seed-test-data.mjs
// One-shot seed of 3 test users (one per role) + 3 sample requests.
// Run AFTER applying supabase/migrations/0001_init.sql and supabase/seed.sql.
//
// Required env vars:
//   SUPABASE_URL              - same as NEXT_PUBLIC_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY - service role key (NEVER expose to client)
//
// Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-test-data.mjs

import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars.");
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false } });

// Email is the canonical identifier. The auth user id is server-assigned when
// createUser runs, so we always look the user up by email afterwards.
const TEST_USERS = [
  { email: "[email protected]",      password: "password123", full_name: "Pat Planner",  role: "planner",        venue_id: null },
  { email: "[email protected]", password: "password123", full_name: "Vic Venue",    role: "venue_manager",  venue_id: "11111111-1111-1111-1111-111111111111" }, // Crown Complex
  { email: "[email protected]",  password: "password123", full_name: "Alex Admin",   role: "cvb_admin",      venue_id: null },
];

// Fixed samplerequest IDs (idempotency - cleanup targets these by exact match).
const SAMPLE_REQUEST_IDS = [
  "11111111-aaaa-bbbb-cccc-000000000001",
  "11111111-aaaa-bbbb-cccc-000000000002",
  "11111111-aaaa-bbbb-cccc-000000000003",
];

async function fetchUserByEmail(email) {
  // GoTrue's listUsers takes a single integer page arg (or no args -> page 1).
  // We keep iterating until we've seen the user or run out of pages.
  let page = 1;
  while (page <= 20) {
    const result = await admin.auth.admin.listUsers(page);
    const users = result?.data?.users ?? result?.users ?? [];
    const hit = users.find((u) => u?.email === email);
    if (hit) return hit;
    if (users.length < 50) return null; // no more pages
    page += 1;
  }
  return null;
}

async function ensureUser(u) {
  // Try create. If it errors with "already registered", fall back to lookup.
  try {
    const created = await admin.auth.admin.createUser({
      email: u.email,
      password: u.password,
      email_confirm: true,
      user_metadata: { full_name: u.full_name, role: u.role, venue_id: u.venue_id },
    });
    if (created?.data?.user) return created.data.user;
  } catch (err) {
    // Fall through to lookup. Common case: user already exists from a prior run.
    const msg = String(err?.message ?? err);
    if (!/already|exists|duplicate/i.test(msg)) throw err;
  }
  const existing = await fetchUserByEmail(u.email);
  if (!existing) throw new Error("Could not find existing user " + u.email);
  return existing;
}

async function ensureProfile(u) {
  // createUser via admin API does NOT fire the handle_new_user trigger, so we
  // upsert the profile ourselves. For ordinary signUp (via Supabase Auth UI),
  // the trigger creates the profile automatically.
  await admin.from("profiles").upsert(
    {
      id: u.id,
      email: u.email,
      full_name: u.full_name,
      role: u.role,
      venue_id: u.venue_id,
    },
    { onConflict: "id" },
  );
}

async function clearSampleRequests() {
  // Cleanup by exact ID - much more reliable than substring matching.
  for (const id of SAMPLE_REQUEST_IDS) {
    await admin.from("request_venues").delete().eq("request_id", id);
    await admin.from("requests").delete().eq("id", id);
  }
}

async function seedSampleRequests(plannerUserId) {
  await clearSampleRequests();

  const VENUE_PRIMARY = "11111111-1111-1111-1111-111111111111"; // Crown Complex
  const VENUE_SECOND  = "22222222-2222-2222-2222-222222222222"; // Segra Stadium
  const VENUE_THIRD   = "33333333-3333-3333-3333-333333333333"; // Tech Conference Center

  const today = new Date();
  const iso = (offset) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };

  // Sample 1 - submitted (both venues still pending)
  await admin.from("requests").insert({
    id: SAMPLE_REQUEST_IDS[0],
    planner_id: plannerUserId,
    event_name: "Spring Robotics Showcase",
    event_type: "Conference",
    start_date: iso(45),
    end_date: iso(47),
    attendee_count: 600,
    status: "submitted",
  });
  await admin.from("request_venues").insert([
    { request_id: SAMPLE_REQUEST_IDS[0], venue_id: VENUE_PRIMARY, status: "pending" },
    { request_id: SAMPLE_REQUEST_IDS[0], venue_id: VENUE_SECOND,  status: "pending" },
  ]);

  // Sample 2 - out_for_review (one accepted, one pending)
  await admin.from("requests").insert({
    id: SAMPLE_REQUEST_IDS[1],
    planner_id: plannerUserId,
    event_name: "Cross-County Cup",
    event_type: "Sports",
    start_date: iso(60),
    end_date: iso(62),
    attendee_count: 2500,
    status: "out_for_review",
  });
  await admin.from("request_venues").insert([
    { request_id: SAMPLE_REQUEST_IDS[1], venue_id: VENUE_PRIMARY, status: "accepted", responded_at: new Date().toISOString() },
    { request_id: SAMPLE_REQUEST_IDS[1], venue_id: VENUE_SECOND,  status: "pending" },
  ]);

  // Sample 3 - declined
  await admin.from("requests").insert({
    id: SAMPLE_REQUEST_IDS[2],
    planner_id: plannerUserId,
    event_name: "Tech Forward Lunch",
    event_type: "Corporate Meeting",
    start_date: iso(30),
    end_date: iso(30),
    attendee_count: 120,
    status: "declined",
  });
  await admin.from("request_venues").insert([
    { request_id: SAMPLE_REQUEST_IDS[2], venue_id: VENUE_THIRD, status: "declined", responded_at: new Date().toISOString() },
  ]);

  console.log("Seeded 3 sample requests.");
}

async function main() {
  console.log("Creating test users...");
  for (const u of TEST_USERS) {
    const created = await ensureUser(u);
    await ensureProfile({ ...u, id: created.id });
    console.log("  - " + u.email + " (" + u.role + ") id=" + created.id);
  }
  const planner = await fetchUserByEmail(TEST_USERS[0].email);
  if (!planner) throw new Error("Planner lookup failed after seeding.");
  await seedSampleRequests(planner.id);
  console.log("Done. Sign in with any of:");
  for (const u of TEST_USERS) console.log("  " + u.email + " / " + u.password);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
