"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverStrongPasswordSchema } from "@/lib/auth/validation";
import { validateNotPastDateTime } from "@/lib/date-validation";
import { getPublicEnv } from "@/lib/env";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";
import { requireRole } from "@/services/db/utils";
import type { Json, ServiceResult, UserRole } from "@/types";

async function logAdminAudit(params: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  newValues?: Record<string, unknown>;
}) {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.from("audit_logs").insert({
      actor_id: params.actorId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      new_values: (params.newValues ?? {}) as Json,
    });
  } catch {
    // Non-blocking audit log write
  }
}

async function logSecurityEvent(params: {
  userId?: string | null;
  email?: string | null;
  eventType: string;
  severity: "info" | "warning" | "high" | "critical";
  description: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.from("security_events").insert({
      user_id: params.userId ?? null,
      email: params.email ?? null,
      event_type: params.eventType,
      severity: params.severity,
      description: params.description,
      metadata: (params.metadata ?? {}) as Json,
    });
  } catch {
    // Non-blocking security event write
  }
}

function getOptionalServiceRoleClient() {
  return createSupabaseServiceRoleClient();
}

// -----------------------------------------------------------------------------
// 1. USER MANAGEMENT ACTIONS
// -----------------------------------------------------------------------------
const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: serverStrongPasswordSchema,
  role: z.enum(["student", "teacher", "admin"]).default("student"),
  phone: z.string().trim().max(30).optional(),
  departmentId: z.string().uuid().nullable().optional(),
  educationalLevelId: z.string().uuid().nullable().optional(),
});

export async function adminCreateUserAccountAction(
  input: z.infer<typeof createUserSchema>,
): Promise<ServiceResult<{ userId: string }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid user creation details.",
    };
  }

  const serviceClient = getOptionalServiceRoleClient();
  if (!serviceClient) {
    return {
      ok: false,
      error:
        "Server configuration incomplete: SUPABASE_SERVICE_ROLE_KEY is missing in .env.local.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const { data, error } = await serviceClient.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: {
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || "",
    },
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message ?? "Failed to create Auth account." };
  }
  const createdUserId = data.user.id;

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      role: parsed.data.role,
      phone: parsed.data.phone || null,
      department_id: null,
      educational_level_id: null,
      status: "active",
    })
    .eq("id", createdUserId);

  if (profileError) {
    return { ok: false, error: profileError.message };
  }

  await Promise.all([
    logAdminAudit({
      actorId: adminCheck.data.userId,
      action: "admin.user_created",
      entityType: "profiles",
      entityId: createdUserId,
      newValues: {
        email: parsed.data.email,
        role: parsed.data.role,
      },
    }),
    logSecurityEvent({
      userId: createdUserId,
      email: parsed.data.email,
      eventType: "registration",
      severity: "info",
      description: `Admin created ${parsed.data.role} account (${parsed.data.email}).`,
      metadata: { createdBy: adminCheck.data.userId },
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { ok: true, data: { userId: createdUserId } };
}

const bulkImportItemSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  role: z.enum(["student", "teacher"]).default("student"),
  phone: z.string().trim().max(30).optional(),
  departmentCode: z.string().trim().max(30).optional(),
  levelCode: z.string().trim().max(30).optional(),
});

export async function adminBulkImportUsersAction(
  rows: Array<z.infer<typeof bulkImportItemSchema>>,
): Promise<
  ServiceResult<{
    importedCount: number;
    failures: Array<{ email: string; reason: string }>;
  }>
> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, error: "No valid rows supplied for bulk import." };
  }

  if (rows.length > 200) {
    return { ok: false, error: "Bulk import is limited to 200 accounts per batch." };
  }

  const serviceClient = getOptionalServiceRoleClient();
  if (!serviceClient) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is required in .env.local for bulk user creation.",
    };
  }

  const supabase = await createSupabaseServerClient();

  let importedCount = 0;
  const failures: Array<{ email: string; reason: string }> = [];

  // Process in concurrent batches of 5 for fast throughput without overloading Auth
  const BATCH_SIZE = 5;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const slice = rows.slice(i, i + BATCH_SIZE);
    await Promise.all(
      slice.map(async (rawRow) => {
        const parsed = bulkImportItemSchema.safeParse(rawRow);
        if (!parsed.success) {
          failures.push({
            email: rawRow.email || "unknown",
            reason: parsed.error.issues[0]?.message ?? "Validation error",
          });
          return;
        }
        const row = parsed.data;
        const tempPassword = `Lrx!${Math.random().toString(36).slice(2, 8)}A9#`;

        const { data: created, error: authErr } =
          await serviceClient.auth.admin.createUser({
            email: row.email,
            password: tempPassword,
            email_confirm: true,
            user_metadata: {
              full_name: row.fullName,
              phone: row.phone || "",
            },
          });

        if (authErr || !created.user) {
          failures.push({
            email: row.email,
            reason: authErr?.message ?? "Failed to create Auth user",
          });
          return;
        }

        const { error: profErr } = await supabase
          .from("profiles")
          .update({
            full_name: row.fullName,
            role: row.role,
            phone: row.phone || null,
            department_id: null,
            educational_level_id: null,
            status: "active",
          })
          .eq("id", created.user.id);

        if (profErr) {
          failures.push({ email: row.email, reason: profErr.message });
          return;
        }
        importedCount += 1;
      }),
    );
  }

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.users_bulk_imported",
    entityType: "profiles",
    newValues: { importedCount, failedCount: failures.length },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { ok: true, data: { importedCount, failures } };
}

export async function adminChangeUserRoleAction(params: {
  targetUserId: string;
  role: UserRole;
}): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void params;

  return {
    ok: false,
    error: "User roles are protected from unauthorized modification.",
  };
}

export async function adminChangeUserStatusAction(params: {
  targetUserId: string;
  status: "active" | "suspended";
  reason?: string;
}): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  if (params.targetUserId === adminCheck.data.userId && params.status === "suspended") {
    return {
      ok: false,
      error: "You cannot suspend your own active administrator account.",
    };
  }

  const trimmedReason = (params.reason ?? "").trim();
  if (params.status === "suspended" && trimmedReason.length < 3) {
    return {
      ok: false,
      error: "A suspension reason (at least 3 characters) is required.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("email, full_name")
    .eq("id", params.targetUserId)
    .maybeSingle();

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("profiles")
    .update({
      status: params.status,
      suspension_reason: params.status === "suspended" ? trimmedReason : null,
      suspended_at: params.status === "suspended" ? nowIso : null,
      suspended_by: params.status === "suspended" ? adminCheck.data.userId : null,
      deletion_state: params.status === "active" ? "none" : undefined,
    })
    .eq("id", params.targetUserId);

  if (error) return { ok: false, error: error.message };

  await Promise.all([
    logAdminAudit({
      actorId: adminCheck.data.userId,
      action:
        params.status === "suspended"
          ? "admin.user_suspended"
          : "admin.user_activated",
      entityType: "profiles",
      entityId: params.targetUserId,
      newValues: {
        status: params.status,
        reason: trimmedReason || null,
      },
    }),
    logSecurityEvent({
      userId: params.targetUserId,
      email: targetProfile?.email ?? null,
      eventType:
        params.status === "suspended"
          ? "account_suspended"
          : "account_reactivated",
      severity: params.status === "suspended" ? "high" : "info",
      description:
        params.status === "suspended"
          ? `Account suspended by admin. Reason: ${trimmedReason}`
          : "Account reactivated by admin.",
      metadata: {
        actorId: adminCheck.data.userId,
        reason: trimmedReason || null,
      },
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/security");
  return { ok: true, data: { updated: true } };
}

const DELETE_BLOCKING_TABLES = [
  { table: "courses", column: "teacher_id", label: "courses taught" },
  { table: "exams", column: "created_by", label: "exams created" },
  { table: "exam_sessions", column: "created_by", label: "exam sessions created" },
  { table: "conversations", column: "created_by", label: "conversations created" },
  { table: "assignments", column: "created_by", label: "assignments created" },
  { table: "attendance", column: "recorded_by", label: "attendance records" },
  { table: "class_schedules", column: "teacher_id", label: "class schedules taught" },
  { table: "assignment_materials", column: "uploaded_by", label: "assignment materials uploaded" },
  { table: "material_file_versions", column: "uploaded_by", label: "material file versions uploaded" },
  { table: "exam_violation_reviews", column: "reviewer_id", label: "phone detection reviews" },
] as const;

async function countDependentRecords(
  serviceClient: ReturnType<typeof createSupabaseServiceRoleClient>,
  targetUserId: string,
): Promise<{ table: string; label: string; count: number }[]> {
  if (!serviceClient) return [];
  const findings: { table: string; label: string; count: number }[] = [];
  for (const { table, column, label } of DELETE_BLOCKING_TABLES) {
    const { count } = await serviceClient
      .from(table)
      .select("id", { head: true, count: "exact" })
      .filter(column, "eq", targetUserId);
    const c = count ?? 0;
    if (c > 0) {
      findings.push({ table, label, count: c });
    }
  }
  return findings;
}

/**
 * =============================================================================
 * ACCOUNT DELETION STATE MACHINE
 *
 * States (tracked in public.account_deletion_requests):
 *   none              — no deletion in progress
 *   deletion_requested — admin initiated, tracking record created
 *   db_reserved        — (teacher only) DB safety check passed, lock held
 *   storage_cleaned    — (student only) Storage objects deleted
 *   auth_cleaned       — Supabase Auth account deleted
 *   db_finalized       — Profile deleted via RPC (cascades applied)
 *   completed          — All steps succeeded
 *   failed             — A step failed; retryable from last good state
 *   cancelled          — Admin cancelled before irreversible steps
 *
 * Ordering rule: Auth is deleted ONLY after DB reservation succeeds (teacher)
 * or storage is cleaned (student). Never delete Auth before DB is ready.
 * =============================================================================
 */

export async function adminDeleteUserAccountAction(params: {
  targetUserId: string;
}): Promise<ServiceResult<{ deleted: true; role?: string }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  if (params.targetUserId === adminCheck.data.userId) {
    return {
      ok: false,
      error: "You cannot delete your own active administrator account.",
    };
  }

  const serviceClient = getOptionalServiceRoleClient();
  if (!serviceClient) {
    return {
      ok: false,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is required in .env.local to permanently delete Auth accounts.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("email, full_name, role, status, deletion_state")
    .eq("id", params.targetUserId)
    .maybeSingle();

  if (!targetProfile) {
    return {
      ok: false,
      error: "Target user profile not found.",
    };
  }

  const targetRole = targetProfile.role as string;

  // ------------------------------------------------------------------
  // STUDENT DELETION — staged, recoverable deletion
  // ------------------------------------------------------------------
  if (targetRole === "student") {
    return deleteStudentAccount(
      serviceClient,
      supabase,
      adminCheck.data.userId,
      targetProfile,
      params.targetUserId,
    );
  }

  // ------------------------------------------------------------------
  // TEACHER DELETION — DB reservation BEFORE Auth deletion
  // ------------------------------------------------------------------
  if (targetRole === "teacher") {
    return deleteTeacherAccount(
      serviceClient,
      supabase,
      adminCheck.data.userId,
      targetProfile,
      params.targetUserId,
    );
  }

  // ------------------------------------------------------------------
  // ADMIN or unknown role — generic deletion with FK pre-check
  // ------------------------------------------------------------------
  const dependents = await countDependentRecords(
    serviceClient,
    params.targetUserId,
  );
  if (dependents.length > 0) {
    const summary = dependents
      .map((d) => `${d.count} ${d.label}`)
      .join("; ");
    return {
      ok: false,
      error:
        `Cannot delete this account because it still owns: ${summary}. Suspend the account or transfer ownership first, then retry deletion.`,
    };
  }

  const { error: profileError } = await serviceClient
    .from("profiles")
    .delete()
    .eq("id", params.targetUserId);
  if (profileError) {
    return { ok: false, error: profileError.message };
  }

  const { error: authError } = await serviceClient.auth.admin.deleteUser(
    params.targetUserId,
  );
  if (authError) {
    return { ok: false, error: authError.message };
  }

  await Promise.all([
    logAdminAudit({
      actorId: adminCheck.data.userId,
      action: "admin.user_deleted",
      entityType: "profiles",
      entityId: params.targetUserId,
      newValues: {
        email: targetProfile.email,
        role: targetProfile.role,
      },
    }),
    logSecurityEvent({
      userId: null,
      email: targetProfile.email,
      eventType: "account_deleted",
      severity: "high",
      description: `Account ${targetProfile.email} (${params.targetUserId}) permanently deleted by admin.`,
      metadata: { actorId: adminCheck.data.userId },
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/security");
  return { ok: true, data: { deleted: true } };
}

/**
 * Staged student account deletion state machine.
 *
 * States: none → deletion_requested → storage_cleaned → auth_cleaned →
 *         db_finalized → completed
 *
 * Order of operations (NOT cross-service atomic):
 *   1. Create tracking record: state='deletion_requested'
 *   2. Mark profile: status='suspended', deletion_state='in_progress'
 *      (blocks login via proxy middleware; enables resume/retry)
 *   3. Delete Storage objects via Storage API (bucket-specific, exact paths)
 *   4. Update tracking: state='storage_cleaned'
 *   5. Delete Supabase Auth user via auth.admin.deleteUser (idempotent)
 *   6. Update tracking: state='auth_cleaned'
 *   7. Call private.delete_student_account RPC for DB-atomic deletion
 *      of conversations + profile (ON DELETE CASCADE)
 *   8. Update tracking: state='completed', deletion_state='completed'
 *   9. Audit logging (best-effort)
 *
 * Recovery/retry (idempotent at every step):
 *   - Storage removal: missing objects don't error; safe to retry
 *   - Auth deletion: already-deleted users return success from Supabase
 *   - RPC delete_student_account: already-deleted profile returns not-found,
 *     handled gracefully (treated as already completed)
 *   - If Auth fails: tracking stays at 'storage_cleaned', profile suspended,
 *     admin can retry from step 5
 *   - If RPC fails: tracking stays at 'auth_cleaned', Auth is already deleted,
 *     profile orphaned but suspended; admin can retry from step 7
 *   - Cancellation: allowed from 'deletion_requested' or 'storage_cleaned'
 *     (before Auth deletion — irreversible after that)
 */
async function deleteStudentAccount(
  serviceClient: ReturnType<typeof createSupabaseServiceRoleClient>,
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  actorId: string,
  targetProfile: {
    email: string;
    full_name: string | null;
    role: string;
    status: string;
    deletion_state: string;
  },
  targetUserId: string,
): Promise<ServiceResult<{ deleted: true; role: string }>> {
  if (!serviceClient) {
    return {
      ok: false,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is required to permanently delete Auth accounts.",
    };
  }

  const existingState = targetProfile.deletion_state ?? "none";

  // ------------------------------------------------------------------
  // Step 1: Create/verify tracking record (idempotent)
  // ------------------------------------------------------------------
  if (existingState === "none" || existingState === "cancelled") {
    const { error: trackingError } = await supabase
      .from("account_deletion_requests")
      .insert({
        target_user_id: targetUserId,
        target_role: "student",
        actor_id: actorId,
        state: "deletion_requested",
        reason: "Student account deletion initiated by admin.",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .maybeSingle();
    if (trackingError) {
      return { ok: false, error: trackingError.message };
    }
  }

  // ------------------------------------------------------------------
  // Step 2: Mark profile suspended + deletion_state='in_progress'
  //   (idempotent — blocks login, enables resume)
  // ------------------------------------------------------------------
  if (existingState !== "in_progress" && existingState !== "completed") {
    const { error: markError } = await supabase
      .from("profiles")
      .update({
        status: "suspended",
        deletion_state: "in_progress",
      })
      .eq("id", targetUserId);
    if (markError) {
      return { ok: false, error: markError.message };
    }
  }

  // ------------------------------------------------------------------
  // Step 3: Storage cleanup (if not already done)
  //   Exact bucket + exact path matching — no wildcards
  // ------------------------------------------------------------------
  let storageAlreadyCleaned = false;
  if (existingState === "storage_cleaned" || existingState === "auth_cleaned" || existingState === "db_finalized" || existingState === "completed") {
    storageAlreadyCleaned = true;
  }

  if (!storageAlreadyCleaned) {
    const avatarPaths: string[] = [];
    const submissionPaths: string[] = [];
    const messageAttachmentPaths: string[] = [];

    // Profile avatar
    const { data: profileWithAvatar } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", targetUserId)
      .maybeSingle();
    const avatarUrl = profileWithAvatar?.avatar_url;
    if (avatarUrl) {
      avatarPaths.push(avatarUrl);
    }

    // Assignment submission attachments
    const { data: submissions } = await supabase
      .from("assignment_submissions")
      .select("attachment_storage_path")
      .eq("student_id", targetUserId)
      .not("attachment_storage_path", "is", null);
    for (const s of submissions ?? []) {
      if (s.attachment_storage_path) submissionPaths.push(s.attachment_storage_path);
    }

    // Message attachments from messages sent by the student
    const { data: studentMessages } = await supabase
      .from("messages")
      .select("id")
      .eq("sender_id", targetUserId);
    if (studentMessages?.length) {
      const messageIds = studentMessages.map((m) => m.id);
      const { data: attachments } = await supabase
        .from("message_attachments")
        .select("storage_path")
        .in("message_id", messageIds);
      for (const a of attachments ?? []) {
        if (a.storage_path) messageAttachmentPaths.push(a.storage_path);
      }
    }

    // Delete storage objects (service-role bypasses RLS)
    if (avatarPaths.length > 0) {
      await serviceClient.storage.from("profile-pictures").remove(avatarPaths);
    }
    if (submissionPaths.length > 0) {
      await serviceClient.storage.from("assignment-attachments").remove(submissionPaths);
    }
    if (messageAttachmentPaths.length > 0) {
      await serviceClient.storage.from("message-attachments").remove(messageAttachmentPaths);
    }

    // Update tracking to storage_cleaned
    const { error: trackingError } = await supabase
      .from("account_deletion_requests")
      .update({ state: "storage_cleaned", updated_at: new Date().toISOString() })
      .eq("target_user_id", targetUserId)
      .eq("target_role", "student")
      .eq("state", "deletion_requested");
    if (trackingError) {
      return { ok: false, error: trackingError.message };
    }
  }

  // ------------------------------------------------------------------
  // Step 4: Auth deletion (idempotent — already-deleted users return success)
  // ------------------------------------------------------------------
  let authAlreadyDeleted = false;
  if (existingState === "auth_cleaned" || existingState === "db_finalized" || existingState === "completed") {
    authAlreadyDeleted = true;
  }

  if (!authAlreadyDeleted) {
    const { error: authError } = await serviceClient.auth.admin.deleteUser(
      targetUserId,
    );
    if (authError) {
      // Auth deletion failed — tracking stays at 'storage_cleaned',
      // profile remains suspended. Admin can retry from step 5.
      await supabase
        .from("account_deletion_requests")
        .update({ state: "failed", error_message: authError.message, updated_at: new Date().toISOString() })
        .eq("target_user_id", targetUserId)
        .eq("target_role", "student")
        .eq("state", "storage_cleaned");
      await supabase
        .from("profiles")
        .update({ deletion_state: "failed" })
        .eq("id", targetUserId);
      return { ok: false, error: authError.message };
    }

    // Update tracking to auth_cleaned
    const { error: trackingError } = await supabase
      .from("account_deletion_requests")
      .update({ state: "auth_cleaned", updated_at: new Date().toISOString() })
      .eq("target_user_id", targetUserId)
      .eq("target_role", "student")
      .eq("state", "storage_cleaned");
    if (trackingError) {
      return { ok: false, error: trackingError.message };
    }
  }

  // ------------------------------------------------------------------
  // Step 5: DB-atomic deletion via RPC (conversations + profile cascades)
  // ------------------------------------------------------------------
  let dbAlreadyFinalized = false;
  if (existingState === "db_finalized" || existingState === "completed") {
    dbAlreadyFinalized = true;
  }

  if (!dbAlreadyFinalized) {
    const { data: rpcResult, error: rpcError } = await serviceClient.rpc(
      "delete_student_account",
      {
        target_user_id: targetUserId,
        actor_id: actorId,
      },
    );

    if (rpcError) {
      // RPC failed — Auth already deleted, tracking stays at 'auth_cleaned'
      // Profile may still exist; admin can retry from step 7
      await supabase
        .from("account_deletion_requests")
        .update({ state: "failed", error_message: rpcError.message, updated_at: new Date().toISOString() })
        .eq("target_user_id", targetUserId)
        .eq("target_role", "student")
        .eq("state", "auth_cleaned");
      await supabase
        .from("profiles")
        .update({ deletion_state: "failed" })
        .eq("id", targetUserId);
      return { ok: false, error: rpcError.message };
    }

    const rpcOk =
      rpcResult && typeof rpcResult === "object" && "ok" in rpcResult
        ? (rpcResult as { ok?: boolean }).ok === true
        : false;

    if (!rpcOk) {
      const rpcErrMsg =
        rpcResult && typeof rpcResult === "object" && "error" in rpcResult
          ? String((rpcResult as { error?: string }).error)
          : "RPC deletion returned no result";
      await supabase
        .from("account_deletion_requests")
        .update({ state: "failed", error_message: rpcErrMsg, updated_at: new Date().toISOString() })
        .eq("target_user_id", targetUserId)
        .eq("target_role", "student")
        .eq("state", "auth_cleaned");
      await supabase
        .from("profiles")
        .update({ deletion_state: "failed" })
        .eq("id", targetUserId);
      return { ok: false, error: rpcErrMsg };
    }
  }

  // ------------------------------------------------------------------
  // Step 6: Mark tracking as completed
  // ------------------------------------------------------------------
  const { error: finalTrackingError } = await supabase
    .from("account_deletion_requests")
    .update({
      state: "completed",
      updated_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    })
    .eq("target_user_id", targetUserId)
    .eq("target_role", "student")
    .in("state", ["db_finalized", "auth_cleaned", "completed"]);
  if (finalTrackingError) {
    return { ok: false, error: finalTrackingError.message };
  }

  // Mark profile deletion_state as completed (profile may already be gone)
  await supabase
    .from("profiles")
    .update({ deletion_state: "completed" })
    .eq("id", targetUserId);

  // ------------------------------------------------------------------
  // Step 7: Audit logging (best-effort, non-blocking)
  // ------------------------------------------------------------------
  await Promise.all([
    logAdminAudit({
      actorId,
      action: "admin.student_deleted",
      entityType: "profiles",
      entityId: targetUserId,
      newValues: {
        email: targetProfile.email,
        role: targetProfile.role,
        state: "completed",
      },
    }),
    logSecurityEvent({
      userId: null,
      email: targetProfile.email,
      eventType: "account_deleted",
      severity: "high",
      description: `Student account ${targetProfile.email} (${targetUserId}) permanently deleted by admin.`,
      metadata: { actorId },
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/security");
  return {
    ok: true,
    data: { deleted: true, role: targetProfile.role },
  };
}

/**
 * Teacher account deletion state machine with advisory-lock coordination.
 *
 * States: none → deletion_requested → db_reserved → auth_cleaned →
 *         db_finalized → completed
 *
 * CRITICAL ORDERING (prevents race conditions):
 *   1. Create tracking record: state='deletion_requested'
 *   2. Call private.check_and_reserve_teacher_deletion RPC:
 *      - Acquires pg_advisory_xact_lock on teacher ID (transaction-level)
 *      - Row-locks profiles FOR UPDATE
 *      - Checks enrollments + RESTRICT FKs inside the same transaction
 *      - If safe: inserts tracking record with state='db_reserved'
 *      - Returns reserved=true/false
 *   3. ONLY if reserved: Delete Supabase Auth user via auth.admin.deleteUser
 *   4. Update tracking: state='auth_cleaned'
 *   5. Call private.finalize_teacher_deletion RPC:
 *      - Re-acquires same advisory lock
 *      - Verifies tracking state is 'db_reserved'
 *      - Deletes profile
 *      - Updates tracking to 'completed'
 *   6. Audit logging
 *
 * Race prevention mechanism:
 *   - Enrollment creation server actions MUST acquire the same advisory lock
 *     (pg_advisory_xact_lock on hashtext('teacher_del_' || teacher_id))
 *     before inserting a course_enrollment row. This blocks concurrent
 *     enrollment while teacher deletion holds the lock.
 *   - The lock is transaction-scoped: it is held for the entire duration of
 *     check_and_reserve_teacher_deletion and released when that transaction
 *     commits. finalize_teacher_deletion re-acquires it.
 *   - Auth is deleted only AFTER db_reserved is confirmed, so if the RPC
 *     blocks due to a concurrent enrollment, Auth is never deleted.
 *
 * Recovery/retry:
 *   - If Auth fails after db_reserved: tracking stays at 'db_reserved',
 *     profile still exists (suspended), admin can retry Auth deletion
 *   - If finalize RPC fails: tracking stays at 'auth_cleaned', Auth is
 *     already deleted but profile remains; admin can retry from step 5
 *   - Cancellation: allowed from 'deletion_requested' (before db_reserved)
 */
async function deleteTeacherAccount(
  serviceClient: ReturnType<typeof createSupabaseServiceRoleClient>,
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  actorId: string,
  targetProfile: {
    email: string;
    full_name: string | null;
    role: string;
    deletion_state: string;
  },
  targetUserId: string,
): Promise<ServiceResult<{ deleted: true; role: string }>> {
  if (!serviceClient) {
    return {
      ok: false,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is required to permanently delete Auth accounts.",
    };
  }

  const existingState = targetProfile.deletion_state ?? "none";

  // ------------------------------------------------------------------
  // Step 1: Create/verify tracking record (idempotent)
  // ------------------------------------------------------------------
  if (existingState === "none" || existingState === "cancelled") {
    const { error: trackingError } = await supabase
      .from("account_deletion_requests")
      .insert({
        target_user_id: targetUserId,
        target_role: "teacher",
        actor_id: actorId,
        state: "deletion_requested",
        reason: "Teacher account deletion initiated by admin.",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .maybeSingle();
    if (trackingError) {
      return { ok: false, error: trackingError.message };
    }

    // Mark profile suspended
    await supabase
      .from("profiles")
      .update({ status: "suspended", deletion_state: "in_progress" })
      .eq("id", targetUserId);
  }

  // ------------------------------------------------------------------
  // Step 2: DB reservation via RPC with advisory lock (BEFORE Auth deletion)
  // ------------------------------------------------------------------
  let alreadyReserved = false;
  if (existingState === "db_reserved" || existingState === "auth_cleaned" || existingState === "db_finalized" || existingState === "completed") {
    alreadyReserved = true;
  }

  if (!alreadyReserved) {
    const { data: reserveResult, error: reserveError } = await serviceClient.rpc(
      "check_and_reserve_teacher_deletion",
      {
        target_user_id: targetUserId,
        actor_id: actorId,
      },
    );

    if (reserveError) {
      return { ok: false, error: reserveError.message };
    }

    const reserve = reserveResult as {
      ok?: boolean;
      reserved?: boolean;
      reason?: string;
      course_count?: number;
      enrolled_student_count?: number;
      blocked_courses?: Array<{
        course_id: string;
        course_code: string;
        course_title: string;
        enrolled_students: number;
      }>;
    };

    if (!reserve.ok || !reserve.reserved) {
      const detail = reserve.blocked_courses
        ?.map((c) => `${c.course_title} (${c.course_code}): ${c.enrolled_students} enrolled`)
        .join("; ");
      // Mark tracking as failed (blocked, not retryable without manual intervention)
      await supabase
        .from("account_deletion_requests")
        .update({ state: "failed", error_message: reserve.reason, updated_at: new Date().toISOString() })
        .eq("target_user_id", targetUserId)
        .eq("target_role", "teacher")
        .eq("state", "deletion_requested");
      await supabase
        .from("profiles")
        .update({ deletion_state: "failed", status: "active" })
        .eq("id", targetUserId);
      return {
        ok: false,
        error:
          `Cannot delete teacher account: ${reserve.reason}. ` +
          (detail ? `Affected courses: ${detail}. ` : "") +
          "Deactivate the account instead, or remove all enrollments first.",
      };
    }

    // Update tracking to db_reserved
    const { error: trackingError } = await supabase
      .from("account_deletion_requests")
      .update({ state: "db_reserved", updated_at: new Date().toISOString() })
      .eq("target_user_id", targetUserId)
      .eq("target_role", "teacher")
      .eq("state", "deletion_requested");
    if (trackingError) {
      return { ok: false, error: trackingError.message };
    }
  }

  // ------------------------------------------------------------------
  // Step 3: Auth deletion (ONLY after DB reservation confirmed)
  //   Idempotent — already-deleted users return success
  // ------------------------------------------------------------------
  let authAlreadyDeleted = false;
  if (existingState === "auth_cleaned" || existingState === "db_finalized" || existingState === "completed") {
    authAlreadyDeleted = true;
  }

  if (!authAlreadyDeleted) {
    const { error: authError } = await serviceClient.auth.admin.deleteUser(
      targetUserId,
    );
    if (authError) {
      // Auth failed — tracking stays at 'db_reserved', profile still exists
      // (suspended). Admin can retry Auth deletion.
      await supabase
        .from("account_deletion_requests")
        .update({ state: "failed", error_message: authError.message, updated_at: new Date().toISOString() })
        .eq("target_user_id", targetUserId)
        .eq("target_role", "teacher")
        .eq("state", "db_reserved");
      await supabase
        .from("profiles")
        .update({ deletion_state: "failed" })
        .eq("id", targetUserId);
      return { ok: false, error: authError.message };
    }

    // Update tracking to auth_cleaned
    const { error: trackingError } = await supabase
      .from("account_deletion_requests")
      .update({ state: "auth_cleaned", updated_at: new Date().toISOString() })
      .eq("target_user_id", targetUserId)
      .eq("target_role", "teacher")
      .eq("state", "db_reserved");
    if (trackingError) {
      return { ok: false, error: trackingError.message };
    }
  }

  // ------------------------------------------------------------------
  // Step 4: Finalize via RPC (re-acquires advisory lock, verifies reservation)
  // ------------------------------------------------------------------
  let dbAlreadyFinalized = false;
  if (existingState === "db_finalized" || existingState === "completed") {
    dbAlreadyFinalized = true;
  }

  if (!dbAlreadyFinalized) {
    const { data: rpcResult, error: rpcError } = await serviceClient.rpc(
      "finalize_teacher_deletion",
      {
        target_user_id: targetUserId,
        actor_id: actorId,
      },
    );

    if (rpcError) {
      // RPC failed — Auth already deleted, tracking stays at 'auth_cleaned'
      // Profile remains orphaned but suspended; admin can retry from step 5
      await supabase
        .from("account_deletion_requests")
        .update({ state: "failed", error_message: rpcError.message, updated_at: new Date().toISOString() })
        .eq("target_user_id", targetUserId)
        .eq("target_role", "teacher")
        .eq("state", "auth_cleaned");
      await supabase
        .from("profiles")
        .update({ deletion_state: "failed" })
        .eq("id", targetUserId);
      return { ok: false, error: rpcError.message };
    }

    const rpcOk =
      rpcResult && typeof rpcResult === "object" && "ok" in rpcResult
        ? (rpcResult as { ok?: boolean }).ok === true
        : false;

    if (!rpcOk) {
      const rpcErrMsg =
        rpcResult && typeof rpcResult === "object" && "error" in rpcResult
          ? String((rpcResult as { error?: string }).error)
          : "RPC deletion returned no result";
      await supabase
        .from("account_deletion_requests")
        .update({ state: "failed", error_message: rpcErrMsg, updated_at: new Date().toISOString() })
        .eq("target_user_id", targetUserId)
        .eq("target_role", "teacher")
        .eq("state", "auth_cleaned");
      await supabase
        .from("profiles")
        .update({ deletion_state: "failed" })
        .eq("id", targetUserId);
      return { ok: false, error: rpcErrMsg };
    }
  }

  // ------------------------------------------------------------------
  // Step 5: Mark tracking as completed
  // ------------------------------------------------------------------
  const { error: finalTrackingError } = await supabase
    .from("account_deletion_requests")
    .update({
      state: "completed",
      updated_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    })
    .eq("target_user_id", targetUserId)
    .eq("target_role", "teacher")
    .in("state", ["db_finalized", "auth_cleaned", "completed"]);
  if (finalTrackingError) {
    return { ok: false, error: finalTrackingError.message };
  }

  // Mark profile deletion_state as completed (profile may already be gone)
  await supabase
    .from("profiles")
    .update({ deletion_state: "completed" })
    .eq("id", targetUserId);

  // ------------------------------------------------------------------
  // Step 6: Audit logging (best-effort, non-blocking)
  // ------------------------------------------------------------------
  await Promise.all([
    logAdminAudit({
      actorId,
      action: "admin.teacher_deleted",
      entityType: "profiles",
      entityId: targetUserId,
      newValues: {
        email: targetProfile.email,
        role: targetProfile.role,
        state: "completed",
      },
    }),
    logSecurityEvent({
      userId: null,
      email: targetProfile.email,
      eventType: "account_deleted",
      severity: "high",
      description: `Teacher account ${targetProfile.email} (${targetUserId}) permanently deleted by admin.`,
      metadata: { actorId },
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/security");
  return {
    ok: true,
    data: { deleted: true, role: targetProfile.role },
  };
}

/**
 * Deactivates a teacher account via RPC.
 * Sets profile status='suspended'. The Supabase Auth middleware
 * (src/lib/supabase/proxy.ts) checks profile.status on every protected
 * route request and signs out suspended accounts, blocking both new
 * and existing access.
 *
 * Preserves all courses, students, assignments, exams, grades, attendance.
 * Admin can reactivate later via adminChangeUserStatusAction.
 */
export async function adminDeactivateTeacherAccountAction(params: {
  targetUserId: string;
  reason: string;
}): Promise<ServiceResult<{ deactivated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  if (params.targetUserId === adminCheck.data.userId) {
    return {
      ok: false,
      error: "You cannot deactivate your own active administrator account.",
    };
  }

  const trimmedReason = params.reason.trim();
  if (trimmedReason.length < 3) {
    return {
      ok: false,
      error: "A deactivation reason (at least 3 characters) is required.",
    };
  }

  const serviceClient = getOptionalServiceRoleClient();
  if (!serviceClient) {
    return {
      ok: false,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is required to deactivate teacher accounts.",
    };
  }

  const { data: rpcResult, error: rpcError } = await serviceClient.rpc(
    "deactivate_teacher_account",
    {
      target_user_id: params.targetUserId,
      actor_id: adminCheck.data.userId,
      reason: trimmedReason,
    },
  );

  if (rpcError) {
    return { ok: false, error: rpcError.message };
  }

  if (!rpcResult || !(rpcResult as { ok?: boolean }).ok) {
    const rpcErrMsg =
      rpcResult && typeof rpcResult === "object" && "error" in rpcResult
        ? String((rpcResult as { error?: string }).error)
        : "RPC deactivation returned no result";
    return { ok: false, error: rpcErrMsg };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/security");
  return { ok: true, data: { deactivated: true } };
}

export async function adminSendPasswordResetEmailAction(
  targetEmail: string,
): Promise<ServiceResult<{ sent: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const emailParsed = z.string().trim().email().safeParse(targetEmail);
  if (!emailParsed.success) {
    return { ok: false, error: "Invalid email address." };
  }

  const env = getPublicEnv();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(emailParsed.data, {
    redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/reset-password`,
  });

  if (error) return { ok: false, error: error.message };

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.password_reset_dispatched",
    entityType: "auth",
    newValues: { email: emailParsed.data },
  });

  return { ok: true, data: { sent: true } };
}

export async function adminSetUserCustomPermissionAction(params: {
  userId: string;
  permissionId: string;
  isGranted: boolean;
}): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("user_permissions").upsert(
    {
      user_id: params.userId,
      permission_id: params.permissionId,
      granted_by: adminCheck.data.userId,
      is_granted: params.isGranted,
    },
    { onConflict: "user_id,permission_id" },
  );

  if (error) return { ok: false, error: error.message };

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.user_permission_override",
    entityType: "user_permissions",
    entityId: params.userId,
    newValues: { permissionId: params.permissionId, isGranted: params.isGranted },
  });

  revalidatePath("/admin");
  return { ok: true, data: { updated: true } };
}

export async function adminReviewTeacherRequestAction(params: {
  requestId: string;
  approve: boolean;
  reviewNotes?: string;
}): Promise<ServiceResult<{ reviewed: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_review_teacher_request", {
    p_request_id: params.requestId,
    p_approve: params.approve,
    p_review_notes: params.reviewNotes ?? undefined,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { ok: true, data: { reviewed: true } };
}

// -----------------------------------------------------------------------------
// 2. CATEGORIES & COURSE GOVERNANCE ACTIONS
// -----------------------------------------------------------------------------
const saveCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Category name is required.").max(120),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().default(true),
});

export async function adminSaveCategoryAction(
  input: z.infer<typeof saveCategorySchema>,
): Promise<ServiceResult<{ id: string }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const parsed = saveCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category details.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const slug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  if (parsed.data.id) {
    const { data: oldCat } = await supabase
      .from("categories")
      .select("name")
      .eq("id", parsed.data.id)
      .maybeSingle();

    const { data, error } = await supabase
      .from("categories")
      .update({
        name: parsed.data.name,
        slug: slug || "category",
        description: parsed.data.description || null,
        is_active: parsed.data.isActive,
      })
      .eq("id", parsed.data.id)
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Failed to update category." };
    }

    // Keep linked courses' category label synchronized
    if (oldCat && oldCat.name !== parsed.data.name) {
      await supabase
        .from("courses")
        .update({ category: parsed.data.name })
        .eq("category_id", parsed.data.id);
    }

    await logAdminAudit({
      actorId: adminCheck.data.userId,
      action: "admin.category_updated",
      entityType: "categories",
      entityId: data.id,
      newValues: { name: parsed.data.name, isActive: parsed.data.isActive },
    });

    revalidatePath("/admin/courses");
    revalidatePath("/teacher/courses");
    revalidatePath("/student/courses");
    return { ok: true, data: { id: data.id } };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      name: parsed.data.name,
      slug: `${slug || "category"}-${Math.floor(100 + Math.random() * 900)}`,
      description: parsed.data.description || null,
      is_active: parsed.data.isActive,
      created_by: adminCheck.data.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Failed to create category." };
  }

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.category_created",
    entityType: "categories",
    entityId: data.id,
    newValues: { name: parsed.data.name },
  });

  revalidatePath("/admin/courses");
  revalidatePath("/teacher/courses");
  revalidatePath("/student/courses");
  return { ok: true, data: { id: data.id } };
}

export async function adminDeleteCategoryAction(
  categoryId: string,
): Promise<ServiceResult<{ deleted: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  const { data: cat } = await supabase
    .from("categories")
    .select("id, name")
    .eq("id", categoryId)
    .maybeSingle();

  if (!cat) {
    return { ok: false, error: "Category not found." };
  }

  const { count } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .is("deleted_at", null)
    .or(`category_id.eq.${categoryId},category.ilike.${cat.name}`);

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error: `Cannot delete "${cat.name}" because ${count} active course(s) use it.`,
    };
  }

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId);

  if (error) return { ok: false, error: error.message };

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.category_deleted",
    entityType: "categories",
    entityId: categoryId,
    newValues: { name: cat.name },
  });

  revalidatePath("/admin/courses");
  revalidatePath("/teacher/courses");
  revalidatePath("/student/courses");
  return { ok: true, data: { deleted: true } };
}

export async function adminUpdateCourseStatusAction(params: {
  courseId: string;
  status: "draft" | "published" | "archived";
}): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("courses")
    .update({
      status: params.status,
      published_at:
        params.status === "published" ? new Date().toISOString() : undefined,
    })
    .eq("id", params.courseId);

  if (error) return { ok: false, error: error.message };

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: `admin.course_status_${params.status}`,
    entityType: "courses",
    entityId: params.courseId,
    newValues: { status: params.status },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/courses");
  revalidatePath("/teacher/courses");
  revalidatePath("/student/courses");
  return { ok: true, data: { updated: true } };
}

export async function adminSoftDeleteCourseAction(params: {
  courseId: string;
  reason: string;
}): Promise<ServiceResult<{ removed: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const trimmedReason = params.reason.trim();
  if (trimmedReason.length < 5) {
    return {
      ok: false,
      error: "Please provide a clear deletion reason (at least 5 characters).",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, code, teacher_id")
    .eq("id", params.courseId)
    .maybeSingle();

  if (!course) {
    return { ok: false, error: "Course not found." };
  }

  // Soft-delete so historical enrollments, grades, and certificates remain intact
  const { error } = await supabase
    .from("courses")
    .update({
      status: "archived",
      deleted_at: new Date().toISOString(),
      deleted_by: adminCheck.data.userId,
      deletion_reason: trimmedReason,
    })
    .eq("id", params.courseId);

  if (error) return { ok: false, error: error.message };

  // Notify course instructor with mandatory reason
  await supabase.rpc("dispatch_event_notification", {
    p_title: `Course Removed by Administration: ${course.title}`,
    p_body: `Your course "${course.title}" (${course.code}) was removed from active listings. Reason: ${trimmedReason}`,
    p_type: "course",
    p_recipient_ids: [course.teacher_id],
    p_target_scope: "individual",
    p_action_url: "/notifications",
    p_is_announcement: true,
  });

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.course_removed",
    entityType: "courses",
    entityId: course.id,
    newValues: {
      title: course.title,
      code: course.code,
      reason: trimmedReason,
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/courses");
  revalidatePath("/teacher");
  revalidatePath("/teacher/courses");
  revalidatePath("/student");
  revalidatePath("/student/courses");
  return { ok: true, data: { removed: true } };
}

export async function adminRestoreCourseAction(
  courseId: string,
): Promise<ServiceResult<{ restored: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("courses")
    .update({
      status: "draft",
      deleted_at: null,
      deleted_by: null,
      deletion_reason: null,
    })
    .eq("id", courseId);

  if (error) return { ok: false, error: error.message };

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.course_restored",
    entityType: "courses",
    entityId: courseId,
  });

  revalidatePath("/admin/courses");
  revalidatePath("/teacher/courses");
  return { ok: true, data: { restored: true } };
}

export async function adminAssignCourseTeacherAction(params: {
  courseId: string;
  teacherId: string;
}): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void params;

  return {
    ok: false,
    error: "A course's assigned teacher cannot be reassigned after creation.",
  };
}

// -----------------------------------------------------------------------------
// 3. RETIRED DEPARTMENT, LEVEL, CLASS & SCHEDULE ACTIONS
// -----------------------------------------------------------------------------
const departmentSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  headTeacherId: z.string().uuid().nullable().optional(),
});

export async function adminSaveDepartmentAction(
  input: z.infer<typeof departmentSchema>,
): Promise<ServiceResult<{ saved: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void departmentSchema.safeParse(input);
  return { ok: false, error: "Departments module has been retired." };
}

export async function adminDeleteDepartmentAction(
  departmentId: string,
): Promise<ServiceResult<{ deleted: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void departmentId;
  return { ok: false, error: "Departments module has been retired." };
}

const educationalLevelSchema = z.object({
  id: z.string().uuid().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  code: z.string().trim().min(2).max(24),
  name: z.string().trim().min(2).max(120),
  rankOrder: z.number().int().min(1).max(50).default(1),
  description: z.string().trim().max(500).optional(),
});

export async function adminSaveEducationalLevelAction(
  input: z.infer<typeof educationalLevelSchema>,
): Promise<ServiceResult<{ saved: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void educationalLevelSchema.safeParse(input);
  return { ok: false, error: "Educational levels module has been retired." };
}

export async function adminDeleteEducationalLevelAction(
  levelId: string,
): Promise<ServiceResult<{ deleted: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void levelId;
  return { ok: false, error: "Educational levels module has been retired." };
}

const classSchema = z.object({
  id: z.string().uuid().optional(),
  departmentId: z.string().uuid(),
  educationalLevelId: z.string().uuid(),
  advisorTeacherId: z.string().uuid().nullable().optional(),
  code: z.string().trim().min(2).max(24),
  name: z.string().trim().min(2).max(120),
  academicYear: z.string().trim().min(4).max(20),
  maxCapacity: z.number().int().min(1).max(1000).default(40),
});

export async function adminSaveClassAction(
  input: z.infer<typeof classSchema>,
): Promise<ServiceResult<{ saved: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void classSchema.safeParse(input);
  return { ok: false, error: "Classes module has been retired." };
}

export async function adminDeleteClassAction(
  classId: string,
): Promise<ServiceResult<{ deleted: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void classId;
  return { ok: false, error: "Classes module has been retired." };
}

export async function adminAssignStudentToTeacherAction(params: {
  studentId: string;
  teacherId: string;
  classId?: string | null;
}): Promise<ServiceResult<{ assigned: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void params;
  return { ok: false, error: "Class assignments module has been retired." };
}

export async function adminDeleteStudentTeacherAssignmentAction(
  assignmentId: string,
): Promise<ServiceResult<{ deleted: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void assignmentId;
  return { ok: false, error: "Class assignments module has been retired." };
}

// -----------------------------------------------------------------------------
// 4. RETIRED SCHEDULE ACTIONS
// -----------------------------------------------------------------------------
const createScheduleSlotSchema = z.object({
  classId: z.string().uuid(),
  courseId: z.string().uuid(),
  teacherId: z.string().uuid(),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  room: z.string().trim().max(120).optional(),
});

export async function adminCreateClassScheduleSlotAction(
  input: z.infer<typeof createScheduleSlotSchema>,
): Promise<ServiceResult<{ created: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void createScheduleSlotSchema.safeParse(input);
  return { ok: false, error: "Class schedule module has been retired." };
}

export async function adminDeleteClassScheduleSlotAction(
  scheduleId: string,
): Promise<ServiceResult<{ deleted: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;
  void scheduleId;
  return { ok: false, error: "Class schedule module has been retired." };
}

// -----------------------------------------------------------------------------
// 5. SECURITY & DEVICE ACTIONS
// -----------------------------------------------------------------------------
export async function adminToggleDeviceTrustAction(params: {
  deviceId: string;
  isTrusted: boolean;
}): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("user_devices")
    .update({ is_trusted: params.isTrusted })
    .eq("id", params.deviceId);

  if (error) return { ok: false, error: error.message };

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: params.isTrusted ? "admin.device_trusted" : "admin.device_untrusted",
    entityType: "user_devices",
    entityId: params.deviceId,
  });

  revalidatePath("/admin");
  return { ok: true, data: { updated: true } };
}

export async function adminToggleRolePermissionAction(params: {
  roleId: string;
  permissionId: string;
  enable: boolean;
}): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  if (params.enable) {
    const { error } = await supabase.from("role_permissions").upsert(
      {
        role_id: params.roleId,
        permission_id: params.permissionId,
      },
      { onConflict: "role_id,permission_id" },
    );
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("role_permissions")
      .delete()
      .eq("role_id", params.roleId)
      .eq("permission_id", params.permissionId);
    if (error) return { ok: false, error: error.message };
  }

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.role_permission_toggled",
    entityType: "role_permissions",
    entityId: params.roleId,
    newValues: params,
  });

  revalidatePath("/admin");
  return { ok: true, data: { updated: true } };
}

// -----------------------------------------------------------------------------
// 6. NOTIFICATIONS & NON-REPLYABLE ANNOUNCEMENTS ACTIONS
// -----------------------------------------------------------------------------
const dispatchNotificationSchema = z.object({
  targetScope: z.enum([
    "all_students",
    "all_teachers",
    "all_users",
    "individual",
    "one_student",
    "one_teacher",
  ]),
  targetId: z.string().uuid().optional(),
  notificationType: z
    .enum([
      "system",
      "course",
      "exam",
      "assignment",
      "grade",
      "message",
      "review",
      "security",
    ])
    .default("system"),
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(2000),
  scheduledFor: z.string().optional(),
  isAnnouncement: z.boolean().default(true),
});

export async function adminDispatchNotificationAction(
  input: z.infer<typeof dispatchNotificationSchema>,
): Promise<ServiceResult<{ recipientCount: number }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const parsed = dispatchNotificationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid announcement payload.",
    };
  }

  let scheduledForIso: string | null = null;
  if (parsed.data.scheduledFor && parsed.data.scheduledFor.trim()) {
    const scheduleCheck = validateNotPastDateTime({
      dateTime: parsed.data.scheduledFor,
      fieldName: "Scheduled announcement time",
    });
    if (!scheduleCheck.ok) {
      return scheduleCheck;
    }
    scheduledForIso = scheduleCheck.data.dateTime;
  }

  const supabase = await createSupabaseServerClient();

  let recipientIds: string[] = [];
  let dbTargetScope:
    | "all_students"
    | "all_teachers"
    | "all_users"
    | "individual" = "all_users";

  if (
    parsed.data.targetScope === "individual" ||
    parsed.data.targetScope === "one_student" ||
    parsed.data.targetScope === "one_teacher"
  ) {
    if (!parsed.data.targetId) {
      return { ok: false, error: "Please select a recipient user." };
    }
    recipientIds = [parsed.data.targetId];
    dbTargetScope = "individual";
  } else if (parsed.data.targetScope === "all_students") {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", "student")
      .eq("status", "active");
    recipientIds = (data ?? []).map((p) => p.id);
    dbTargetScope = "all_students";
  } else if (parsed.data.targetScope === "all_teachers") {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", "teacher")
      .eq("status", "active");
    recipientIds = (data ?? []).map((p) => p.id);
    dbTargetScope = "all_teachers";
  } else if (parsed.data.targetScope === "all_users") {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("status", "active");
    recipientIds = (data ?? []).map((p) => p.id);
    dbTargetScope = "all_users";
  }

  const { data: notification, error: notifError } = await supabase
    .from("notifications")
    .insert({
      sender_id: adminCheck.data.userId,
      notification_type: parsed.data.notificationType,
      title: parsed.data.title,
      body: parsed.data.body,
      target_scope: dbTargetScope,
      scheduled_for: scheduledForIso,
      is_announcement: true,
      sent_at: scheduledForIso ?? new Date().toISOString(),
    })
    .select("*")
    .single();

  if (notifError || !notification) {
    return {
      ok: false,
      error: notifError?.message ?? "Failed to create announcement.",
    };
  }

  if (recipientIds.length > 0) {
    const recipientRows = recipientIds.map((id) => ({
      notification_id: notification.id,
      recipient_id: id,
    }));
    const { error: recErr } = await supabase
      .from("notification_recipients")
      .insert(recipientRows);
    if (recErr) return { ok: false, error: recErr.message };
  }

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.notification_dispatched",
    entityType: "notifications",
    entityId: notification.id,
    newValues: {
      targetScope: parsed.data.targetScope,
      recipientCount: recipientIds.length,
      isAnnouncement: parsed.data.isAnnouncement,
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/notifications");
  revalidatePath("/notifications");
  revalidatePath("/messages");
  return { ok: true, data: { recipientCount: recipientIds.length } };
}

/**
 * Cancels an account deletion workflow.
 * Allowed from: deletion_requested, storage_cleaned (student), db_reserved (teacher).
 * Not allowed after Auth deletion (auth_cleaned, db_finalized, completed).
 * Reactivates the account by setting status back to 'active' and deletion_state to 'none'.
 */
export async function adminCancelAccountDeletionAction(params: {
  targetUserId: string;
}): Promise<ServiceResult<{ cancelled: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const serviceClient = getOptionalServiceRoleClient();
  if (!serviceClient) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is required.",
    };
  }

  const supabase = await createSupabaseServerClient();

  // Get current tracking state
  const { data: requests } = await supabase
    .from("account_deletion_requests")
    .select("state, target_role")
    .eq("target_user_id", params.targetUserId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const currentState = requests?.state ?? "none";

  // Cancellation only allowed before Auth deletion
  if (
    currentState === "auth_cleaned" ||
    currentState === "db_finalized" ||
    currentState === "completed"
  ) {
    return {
      ok: false,
      error:
        "Cannot cancel deletion after Auth account has been deleted. Deletion is irreversible at this stage.",
    };
  }

  // Allowed states for cancellation: deletion_requested, storage_cleaned, db_reserved
  const allowedStates = [
    "deletion_requested",
    "storage_cleaned",
    "db_reserved",
    "none",
    "failed",
  ];
  if (!allowedStates.includes(currentState)) {
    return {
      ok: false,
      error: `Cannot cancel deletion from state: ${currentState}`,
    };
  }

  // Update tracking to cancelled
  await supabase
    .from("account_deletion_requests")
    .update({
      state: "cancelled",
      updated_at: new Date().toISOString(),
    })
    .eq("target_user_id", params.targetUserId);

  // Reactivate the profile
  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      status: "active",
      deletion_state: "none",
    })
    .eq("id", params.targetUserId);

  if (profileError) {
    return { ok: false, error: profileError.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/security");
  return { ok: true, data: { cancelled: true } };
}

/**
 * Resumes an interrupted account deletion workflow.
 * Re-evaluates the current state and continues from the last good step.
 * Idempotent — safe to call multiple times.
 */
export async function adminResumeAccountDeletionAction(params: {
  targetUserId: string;
}): Promise<ServiceResult<{ resumed: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const serviceClient = getOptionalServiceRoleClient();
  if (!serviceClient) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is required.",
    };
  }

  const supabase = await createSupabaseServerClient();

  // Get current tracking state
  const { data: requests } = await supabase
    .from("account_deletion_requests")
    .select("state, target_role")
    .eq("target_user_id", params.targetUserId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const currentState = requests?.state ?? "none";
  const targetRole = requests?.target_role ?? "student";

  if (currentState === "completed" || currentState === "cancelled") {
    return {
      ok: false,
      error: `Deletion is already ${currentState}. Nothing to resume.`,
    };
  }

  if (currentState === "none") {
    return {
      ok: false,
      error: "No deletion workflow found for this user.",
    };
  }

  // Get the profile to determine role if not in tracking
  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("email, full_name, role, deletion_state")
    .eq("id", params.targetUserId)
    .maybeSingle();

  if (!targetProfile) {
    return { ok: false, error: "Target user profile not found." };
  }

  const role = targetRole ?? (targetProfile.role as string);
  const actorId = adminCheck.data.userId;

  if (role === "student") {
    // Resume student deletion from current state
    const result = await deleteStudentAccount(
      serviceClient,
      supabase,
      actorId,
      {
        email: targetProfile.email,
        full_name: targetProfile.full_name,
        role: targetProfile.role,
        status: "active",
        deletion_state: targetProfile.deletion_state ?? "none",
      },
      params.targetUserId,
    );
    if (!result.ok) return result;
    return { ok: true, data: { resumed: true } };
  }

  if (role === "teacher") {
    // Resume teacher deletion from current state
    const result = await deleteTeacherAccount(
      serviceClient,
      supabase,
      actorId,
      {
        email: targetProfile.email,
        full_name: targetProfile.full_name,
        role: targetProfile.role,
        deletion_state: targetProfile.deletion_state ?? "none",
      },
      params.targetUserId,
    );
    if (!result.ok) return result;
    return { ok: true, data: { resumed: true } };
  }

  return {
    ok: false,
    error: `Cannot resume deletion for role: ${role}`,
  };
}

// -----------------------------------------------------------------------------
// 7. REVIEWS MODERATION ACTIONS (NEVER MODIFIES RATING VALUES)
// -----------------------------------------------------------------------------
const moderateReviewSchema = z.object({
  reviewId: z.string().uuid(),
  reviewType: z.enum(["course", "teacher"]),
  action: z.enum(["approve", "hide", "remove"]),
  reason: z.string().trim().max(500).optional(),
});

export async function adminModerateReviewAction(
  input: z.infer<typeof moderateReviewSchema>,
): Promise<ServiceResult<{ updated: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const parsed = moderateReviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid moderation request.",
    };
  }

  const trimmedReason = (parsed.data.reason ?? "").trim();
  if (parsed.data.action !== "approve" && trimmedReason.length < 3) {
    return {
      ok: false,
      error: "A moderation reason is required when hiding or removing a review.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const moderationStatus =
    parsed.data.action === "approve"
      ? "approved"
      : parsed.data.action === "hide"
        ? "hidden"
        : "removed";
  const isPublished = parsed.data.action === "approve";
  const nowIso = new Date().toISOString();

  if (parsed.data.reviewType === "course") {
    const { error } = await supabase
      .from("course_reviews")
      .update({
        moderation_status: moderationStatus,
        moderation_reason: isPublished ? null : trimmedReason,
        moderated_by: adminCheck.data.userId,
        moderated_at: nowIso,
        is_published: isPublished,
      })
      .eq("id", parsed.data.reviewId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("teacher_reviews")
      .update({
        moderation_status: moderationStatus,
        moderation_reason: isPublished ? null : trimmedReason,
        moderated_by: adminCheck.data.userId,
        moderated_at: nowIso,
        is_published: isPublished,
      })
      .eq("id", parsed.data.reviewId);
    if (error) return { ok: false, error: error.message };
  }

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: `admin.review_${moderationStatus}`,
    entityType:
      parsed.data.reviewType === "course" ? "course_reviews" : "teacher_reviews",
    entityId: parsed.data.reviewId,
    newValues: {
      moderationStatus,
      reason: trimmedReason || null,
    },
  });

  revalidatePath("/admin/reviews");
  revalidatePath("/student/courses");
  revalidatePath("/teacher/ratings");
  return { ok: true, data: { updated: true } };
}

// -----------------------------------------------------------------------------
// 8. ADMIN PLATFORM SETTINGS ACTION
// -----------------------------------------------------------------------------
const platformSettingsInputSchema = z.object({
  platformName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(2).max(80),
  defaultLocale: z.enum(["en", "ar", "de", "it", "fr"]),
  defaultTheme: z.enum(["light", "dark", "system"]),
  maxExamViolations: z.number().int().min(0).max(20),
  requireTeacherApproval: z.boolean(),
  allowStudentSelfEnrollment: z.boolean(),
  maintenanceMode: z.boolean(),
});

export async function adminSavePlatformSettingsAction(
  input: z.infer<typeof platformSettingsInputSchema>,
): Promise<ServiceResult<{ saved: true }>> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const parsed = platformSettingsInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid platform settings.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from("platform_settings").upsert(
    [
      {
        key: "platform_identity",
        value: {
          name: parsed.data.platformName,
          tagline: parsed.data.tagline,
          default_locale: parsed.data.defaultLocale,
          default_theme: parsed.data.defaultTheme,
          supported_locales: ["en", "ar", "de", "it", "fr"],
        },
        description: "Public platform identity and regional defaults.",
        is_public: true,
        updated_by: adminCheck.data.userId,
      },
      {
        key: "security_policies",
        value: {
          max_exam_violations: parsed.data.maxExamViolations,
          require_teacher_approval: parsed.data.requireTeacherApproval,
          allow_student_self_enrollment: parsed.data.allowStudentSelfEnrollment,
          maintenance_mode: parsed.data.maintenanceMode,
        },
        description: "Platform security, proctoring, and enrollment policies.",
        is_public: false,
        updated_by: adminCheck.data.userId,
      },
    ],
    { onConflict: "key" },
  );

  if (error) return { ok: false, error: error.message };

  await logAdminAudit({
    actorId: adminCheck.data.userId,
    action: "admin.platform_settings_updated",
    entityType: "platform_settings",
    newValues: parsed.data,
  });

  revalidatePath("/admin");
  return { ok: true, data: { saved: true } };
}

/**
 * Returns a preview of all student-owned records that would be removed
 * upon permanent deletion. Does not modify any data.
 */
export async function adminGetStudentDeletionPreviewAction(params: {
  targetUserId: string;
}): Promise<
  ServiceResult<{
    enrollments: number;
    submissions: number;
    lessonProgress: number;
    examAttempts: number;
    courseReviews: number;
    teacherReviews: number;
    studySessions: number;
    lessonNotes: number;
    favorites: number;
    userDevices: number;
    messages: number;
    notificationRecipients: number;
    conversationParticipants: number;
    certificates: number;
    attendanceRecords: number;
    storageObjects: number;
  }>
> {
  const adminCheck = await requireRole(["admin"]);
  if (!adminCheck.ok) return adminCheck;

  const supabase = await createSupabaseServerClient();
  const targetUserId = params.targetUserId;

  const [
    enrollmentsRes,
    submissionsRes,
    lessonProgressRes,
    examAttemptsRes,
    courseReviewsRes,
    teacherReviewsRes,
    studySessionsRes,
    lessonNotesRes,
    favoritesRes,
    userDevicesRes,
    messagesRes,
    notificationRecipientsRes,
    conversationParticipantsRes,
    certificatesRes,
    attendanceRecordsRes,
    avatarRes,
    submissionPathsRes,
  ] = await Promise.all([
    supabase
      .from("course_enrollments")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("assignment_submissions")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("lesson_progress")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("exam_attempts")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("course_reviews")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("teacher_reviews")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("study_sessions")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("lesson_notes")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("favorites")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("user_devices")
      .select("id", { head: true, count: "exact" })
      .eq("user_id", targetUserId),
    supabase
      .from("messages")
      .select("id", { head: true, count: "exact" })
      .eq("sender_id", targetUserId),
    supabase
      .from("notification_recipients")
      .select("id", { head: true, count: "exact" })
      .eq("recipient_id", targetUserId),
    supabase
      .from("conversation_participants")
      .select("id", { head: true, count: "exact" })
      .eq("user_id", targetUserId),
    supabase
      .from("certificates")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("attendance_records")
      .select("id", { head: true, count: "exact" })
      .eq("student_id", targetUserId),
    supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", targetUserId)
      .maybeSingle(),
    supabase
      .from("assignment_submissions")
      .select("attachment_storage_path")
      .eq("student_id", targetUserId)
      .not("attachment_storage_path", "is", null),
  ]);

  const avatarUrl = avatarRes.data?.avatar_url ?? null;
  const submissionPaths = (submissionPathsRes.data ?? []).filter(
    (s) => s.attachment_storage_path,
  );
  const messageAttachmentPaths: string[] = [];
  if (messagesRes.count ?? 0 > 0) {
    const { data: studentMessages } = await supabase
      .from("messages")
      .select("id")
      .eq("sender_id", targetUserId);
    if (studentMessages?.length) {
      const { data: attachments } = await supabase
        .from("message_attachments")
        .select("storage_path");
      for (const a of attachments ?? []) {
        if (a.storage_path) messageAttachmentPaths.push(a.storage_path);
      }
    }
  }

  const storageObjects =
    (avatarUrl ? 1 : 0) + submissionPaths.length + messageAttachmentPaths.length;

  return {
    ok: true,
    data: {
      enrollments: enrollmentsRes.count ?? 0,
      submissions: submissionsRes.count ?? 0,
      lessonProgress: lessonProgressRes.count ?? 0,
      examAttempts: examAttemptsRes.count ?? 0,
      courseReviews: courseReviewsRes.count ?? 0,
      teacherReviews: teacherReviewsRes.count ?? 0,
      studySessions: studySessionsRes.count ?? 0,
      lessonNotes: lessonNotesRes.count ?? 0,
      favorites: favoritesRes.count ?? 0,
      userDevices: userDevicesRes.count ?? 0,
      messages: messagesRes.count ?? 0,
      notificationRecipients: notificationRecipientsRes.count ?? 0,
      conversationParticipants: conversationParticipantsRes.count ?? 0,
      certificates: certificatesRes.count ?? 0,
      attendanceRecords: attendanceRecordsRes.count ?? 0,
      storageObjects,
    },
  };
}

/**
 * Checks whether a teacher account can be safely deleted.
 * Returns block details if enrolled students exist or RESTRICT FK dependencies remain.
 */
export async function adminCheckTeacherDeletionSafetyAction(params: {
  targetUserId: string;
}): Promise<
  ServiceResult<{
    safe: boolean;
    reason: string;
    courseCount: number;
    enrolledStudentCount: number;
    blockedCourses: Array<{
      courseId: string;
      courseCode: string;
      courseTitle: string;
      enrolledStudents: number;
    }>;
    dependentCount: number;
  }>
> {
  const adminResult = await requireRole(["admin"]);
  if (!adminResult.ok) return adminResult;

  const supabase = await createSupabaseServerClient();
  const targetUserId = params.targetUserId;

  // Get all courses owned by the teacher
  const { data: courses } = await supabase
    .from("courses")
    .select("id, code, title")
    .eq("teacher_id", targetUserId);

  const blockedCourses: Array<{
    courseId: string;
    courseCode: string;
    courseTitle: string;
    enrolledStudents: number;
  }> = [];
  let totalEnrolled = 0;
  for (const c of courses ?? []) {
    const { count: studentCount } = await supabase
      .from("course_enrollments")
      .select("id", { head: true, count: "exact" })
      .eq("course_id", c.id)
      .eq("status", "active");
    const sc = studentCount ?? 0;
    if (sc > 0) {
      blockedCourses.push({
        courseId: c.id,
        courseCode: c.code,
        courseTitle: c.title,
        enrolledStudents: sc,
      });
      totalEnrolled += sc;
    }
  }

  if (totalEnrolled > 0) {
    return {
      ok: true,
      data: {
        safe: false,
        reason:
          "Teacher has enrolled students in one or more courses. Permanent deletion is blocked to protect student data.",
        courseCount: courses?.length ?? 0,
        enrolledStudentCount: totalEnrolled,
        blockedCourses,
        dependentCount: blockedCourses.length,
      },
    };
  }

  // Check remaining RESTRICT FK dependencies
  const serviceClient = getOptionalServiceRoleClient();
  if (!serviceClient) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is required for safety checks.",
    };
  }

  const dependents = await countDependentRecords(serviceClient, targetUserId);
  if (dependents.length > 0) {
    return {
      ok: true,
      data: {
        safe: false,
        reason:
          "Teacher still owns academic content that must be transferred or deleted first.",
        courseCount: courses?.length ?? 0,
        enrolledStudentCount: 0,
        blockedCourses: [],
        dependentCount: dependents.length,
      },
    };
  }

  return {
    ok: true,
    data: {
      safe: true,
      reason: "Teacher can be safely deleted.",
      courseCount: courses?.length ?? 0,
      enrolledStudentCount: 0,
      blockedCourses: [],
      dependentCount: 0,
    },
  };
}
