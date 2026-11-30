#!/usr/bin/env node
/**
 * DRY-RUN report for resetting all NON-ADMIN users from Learnix.
 *
 * This script NEVER deletes anything. It only inspects the database and prints
 * the exact records that a future reset would remove, so an administrator can
 * review the plan before any destructive operation is performed.
 *
 * Administrator accounts are identified strictly from the trusted database
 * record (profiles.role = 'admin' AND profiles.status = 'active'), never from a
 * frontend value.
 *
 * Usage:
 *   node --env-file=.env.local scripts/reset-nonadmin-users.dryrun.mjs
 *
 * Required env (from .env.local):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)
 */

import { createClient } from "@supabase/supabase-js";

// User-specific tables to count per non-admin user. FK ON DELETE behaviour is
// documented in supabase/migrations; this list mirrors the cascade/restrict map.
const USER_SCOPED_TABLES = [
  "course_enrollments",
  "lesson_progress",
  "favorites",
  "lesson_notes",
  "student_teacher_assignments",
  "exam_attempts",
  "assignment_submissions",
  "notification_recipients",
  "conversation_participants",
  "messages",
  "attendance_records",
  "course_reviews",
  "teacher_reviews",
  "certificates",
  "study_sessions",
  "user_devices",
];

// RESTRICT dependencies that BLOCK deletion until cleared/transferred.
const RESTRICT_TABLES = [
  { table: "courses", column: "teacher_id", label: "courses taught" },
  { table: "exams", column: "created_by", label: "exams created" },
  { table: "exam_sessions", column: "created_by", label: "exam sessions" },
  { table: "conversations", column: "created_by", label: "conversations" },
  { table: "assignments", column: "created_by", label: "assignments" },
  { table: "attendance", column: "recorded_by", label: "attendance logs" },
  { table: "class_schedules", column: "teacher_id", label: "class schedules" },
  { table: "assignment_materials", column: "uploaded_by", label: "materials" },
  { table: "material_file_versions", column: "uploaded_by", label: "versions" },
  { table: "exam_violation_reviews", column: "reviewer_id", label: "reviews" },
];

async function count(supabase, table, column, value) {
  const { count: c, error } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq(column, value);
  if (error) return `ERR(${error.message})`;
  return c ?? 0;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) must be set.",
    );
  }
  const supabase = createClient(url, key, {
    auth: { persistSession: false },
  });

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, status, deletion_state")
    .order("created_at", { ascending: true });
  if (error) throw error;

  const admins = (profiles ?? []).filter(
    (p) => p.role === "admin" && p.status === "active",
  );
  const adminIds = new Set(admins.map((a) => a.id));
  const nonAdmins = (profiles ?? []).filter((p) => !adminIds.has(p.id));

  console.log("\n=== LEARNIX NON-ADMIN RESET — DRY RUN (no changes made) ===");
  console.log(`Total profiles: ${profiles?.length ?? 0}`);
  console.log(
    `Administrators PRESERVED (role=admin, status=active): ${admins.length}`,
  );
  for (const a of admins) console.log(`  [ADMIN KEEP] ${a.email} (${a.id})`);
  console.log(`\nNon-admin accounts that WOULD be removed: ${nonAdmins.length}`);

  let blocked = 0;
  for (const u of nonAdmins) {
    const scoped = {};
    for (const t of USER_SCOPED_TABLES) {
      const col = t === "messages" || t === "conversation_participants"
        ? (t === "messages" ? "sender_id" : "user_id")
        : t === "notification_recipients"
          ? "recipient_id"
          : "student_id";
      scoped[t] = await count(supabase, t, col, u.id);
    }
    const restrict = {};
    for (const r of RESTRICT_TABLES) {
      restrict[r.label] = await count(supabase, r.table, r.column, u.id);
    }
    const isBlocked = Object.values(restrict).some(
      (v) => typeof v === "number" && v > 0,
    );
    if (isBlocked) blocked++;
    console.log(`\n- ${u.role.toUpperCase()} ${u.email} (${u.id})`);
    console.log(`  status=${u.status} deletion_state=${u.deletion_state}`);
    console.log(`  scoped records: ${JSON.stringify(scoped)}`);
    if (isBlocked) {
      console.log(`  BLOCKED by RESTRICT deps: ${JSON.stringify(restrict)}`);
    }
  }

  console.log("\n=== SUMMARY ===");
  console.log(`Non-admin total: ${nonAdmins.length}`);
  console.log(`  blocked by RESTRICT (need transfer/delete first): ${blocked}`);
  console.log(`  clear to delete: ${nonAdmins.length - blocked}`);
  console.log(
    "\nNo data was modified. Review this plan, take a database backup, then",
  );
  console.log(
    "perform deletion through the Admin User Management UI (which preserves",
  );
  console.log("admins and handles RESTRICT dependencies safely).");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});