import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthenticatedActor, type TableRow } from "@/services/db/utils";
import type { ServiceResult } from "@/types";

export type ConversationRow = TableRow<"conversations">;
export type MessageRow = TableRow<"messages">;
export type MessageAttachmentRow = TableRow<"message_attachments">;
export type ContactMessageRow = TableRow<"contact_messages">;

export const publicContactMessageSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  subject: z.string().trim().min(4).max(120),
  message: z.string().trim().min(15).max(1500),
  locale: z.enum(["en", "ar", "de", "it", "fr"]).default("en"),
});

async function ensureContactMessageAdminNotification(input: {
  contactMessageId: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
}): Promise<boolean> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    console.error("[contact] admin notification fallback is unavailable: service role key missing");
    return false;
  }

  const { data: admins, error: adminsError } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .eq("status", "active");

  if (adminsError) {
    console.error("[contact] failed to load active admins for notification", adminsError);
    return false;
  }

  if (!admins || admins.length === 0) {
    console.error("[contact] no active admins available for contact message notification");
    return false;
  }

  const metadata = {
    contact_message_id: input.contactMessageId,
    sender_name: input.fullName,
    sender_email: input.email,
    subject: input.subject,
  };

  const { data: existingNotification, error: existingError } = await supabase
    .from("notifications")
    .select("id")
    .contains("metadata", { contact_message_id: input.contactMessageId })
    .maybeSingle();

  if (existingError) {
    console.error("[contact] failed to check for an existing admin notification", existingError);
    return false;
  }

  let notificationId = existingNotification?.id;
  if (!notificationId) {
    const { data: notification, error: notificationError } = await supabase
      .from("notifications")
      .insert({
        sender_id: null,
        notification_type: "system",
        title: `New Contact Inquiry: ${input.subject.slice(0, 80)}`,
        body: `${input.fullName} (${input.email}): ${input.message.slice(0, 160)}`,
        action_url: "/admin/notifications?tab=inquiries",
        metadata,
        target_scope: "individual",
        is_announcement: false,
        sent_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (notificationError || !notification) {
      console.error(
        "[contact] failed to create admin notification",
        notificationError ?? "Notification row was not returned",
      );
      return false;
    }

    notificationId = notification.id;
  }

  const { error: recipientsError } = await supabase.from("notification_recipients").upsert(
    admins.map((admin) => ({
      notification_id: notificationId,
      recipient_id: admin.id,
      is_read: false,
    })),
    { onConflict: "notification_id,recipient_id", ignoreDuplicates: true },
  );

  if (recipientsError) {
    console.error("[contact] failed to notify admins about contact message", recipientsError);
    return false;
  }

  return true;
}

export async function submitPublicContactMessage(
  input: z.infer<typeof publicContactMessageSchema>,
): Promise<ServiceResult<{ submitted: true; notificationSent: boolean }>> {
  const parsed = publicContactMessageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid contact message input.",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true, data: { submitted: true, notificationSent: false } };
  }

  const contactMessageId = randomUUID();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("contact_messages").insert({
    id: contactMessageId,
    full_name: parsed.data.fullName,
    email: parsed.data.email,
    subject: parsed.data.subject,
    message: parsed.data.message,
    locale: parsed.data.locale,
    status: "pending",
  });

  if (error) return { ok: false, error: error.message };

  const notificationSent = await ensureContactMessageAdminNotification({
    contactMessageId,
    fullName: parsed.data.fullName,
    email: parsed.data.email,
    subject: parsed.data.subject,
    message: parsed.data.message,
  });

  return { ok: true, data: { submitted: true, notificationSent } };
}

export async function listMyConversations(): Promise<ServiceResult<ConversationRow[]>> {
  const actorResult = await getAuthenticatedActor();
  if (!actorResult.ok) return actorResult;
  if (!actorResult.data) return { ok: false, error: "Authentication required." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .order("last_message_at", { ascending: false });

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: data ?? [] };
}

export async function sendConversationMessage(params: {
  conversationId: string;
  body: string;
  replyToId?: string | null;
}): Promise<ServiceResult<MessageRow>> {
  const trimmed = params.body.trim();
  if (!trimmed) {
    return { ok: false, error: "Message body cannot be empty." };
  }

  const actorResult = await getAuthenticatedActor();
  if (!actorResult.ok) return actorResult;
  if (!actorResult.data) return { ok: false, error: "Authentication required." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: params.conversationId,
      sender_id: actorResult.data.userId,
      body: trimmed,
      reply_to_id: params.replyToId ?? null,
    })
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, data };
}
