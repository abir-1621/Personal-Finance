"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { normalizeProfileUpdateRequest } from "@/lib/data";
import { actionError, textValue } from "@/lib/form";
import { requireAdmin, requireUser } from "@/lib/auth";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/lib/types";

const profileRequestSchema = z.object({
  phone: z.string().min(6, "Enter a valid phone number.").max(30),
  address: z.string().min(3, "Enter your address.").max(300),
  nominee_name: z.string().min(2, "Enter nominee full name.").max(120),
  nominee_phone: z.string().min(6, "Enter a valid nominee phone number.").max(30),
  nominee_nid: z.string().max(60).optional(),
  nominee_relation: z.string().max(60).optional()
});

const reviewSchema = z.object({
  id: z.string().uuid("Missing request id."),
  status: z.enum(["APPROVED", "REJECTED"])
});

export async function requestProfileUpdateAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const { profile: actor } = await requireUser();
    const values = profileRequestSchema.parse({
      phone: textValue(formData, "phone"),
      address: textValue(formData, "address"),
      nominee_name: textValue(formData, "nominee_name"),
      nominee_phone: textValue(formData, "nominee_phone"),
      nominee_nid: textValue(formData, "nominee_nid") || undefined,
      nominee_relation: textValue(formData, "nominee_relation") || undefined
    });

    const admin = createServiceRoleClient();

    if (actor.role === "ADMIN") {
      const now = new Date().toISOString();
      const profileUpdates = {
        phone: values.phone,
        address: values.address,
        nominee_name: values.nominee_name,
        nominee_phone: values.nominee_phone,
        nominee_nid: values.nominee_nid ?? null,
        nominee_relation: values.nominee_relation ?? null,
        updated_at: now
      };

      const { error: updateError } = await admin
        .from("profiles")
        .update(profileUpdates)
        .eq("id", actor.id);

      if (updateError) {
        return { error: updateError.message };
      }

      await writeAuditLog({
        action: "UPDATE_OWN_PROFILE",
        tableName: "profiles",
        recordId: actor.id,
        oldValue: {
          phone: actor.phone,
          address: actor.address,
          nominee_name: actor.nominee_name,
          nominee_phone: actor.nominee_phone,
          nominee_nid: actor.nominee_nid,
          nominee_relation: actor.nominee_relation
        },
        newValue: profileUpdates,
        performedBy: actor.id
      });

      revalidatePath("/profile");
      revalidatePath("/dashboard");
      revalidatePath("/admin/members");
      return { success: "Profile & nominee details saved." };
    }

    const { data: existingPending } = await admin
      .from("profile_update_requests")
      .select("*")
      .eq("member_id", actor.id)
      .eq("status", "PENDING")
      .maybeSingle();

    const payload = {
      member_id: actor.id,
      phone: values.phone,
      address: values.address,
      nominee_name: values.nominee_name,
      nominee_phone: values.nominee_phone,
      nominee_nid: values.nominee_nid ?? null,
      nominee_relation: values.nominee_relation ?? null,
      status: "PENDING" as const
    };

    if (existingPending) {
      const { data, error } = await admin
        .from("profile_update_requests")
        .update({
          ...payload,
          updated_at: new Date().toISOString()
        })
        .eq("id", existingPending.id)
        .select()
        .single();

      if (error || !data) {
        return { error: error?.message ?? "Unable to update pending profile request." };
      }

      await writeAuditLog({
        action: "REQUEST_PROFILE_UPDATE",
        tableName: "profile_update_requests",
        recordId: String(data.id),
        oldValue: normalizeProfileUpdateRequest(existingPending as Record<string, unknown>),
        newValue: normalizeProfileUpdateRequest(data as Record<string, unknown>),
        performedBy: actor.id
      });
    } else {
      const { data, error } = await admin
        .from("profile_update_requests")
        .insert(payload)
        .select()
        .single();

      if (error || !data) {
        return { error: error?.message ?? "Unable to submit profile update request." };
      }

      await writeAuditLog({
        action: "REQUEST_PROFILE_UPDATE",
        tableName: "profile_update_requests",
        recordId: String(data.id),
        newValue: normalizeProfileUpdateRequest(data as Record<string, unknown>),
        performedBy: actor.id
      });
    }

    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/admin/members");
    return { success: "Profile & nominee details submitted for admin approval." };
  } catch (error) {
    return { error: actionError(error) };
  }
}

export async function reviewProfileUpdateAction(formData: FormData) {
  try {
    const { profile: actor } = await requireAdmin();
    const values = reviewSchema.parse({
      id: textValue(formData, "id"),
      status: textValue(formData, "status")
    });

    const admin = createServiceRoleClient();
    const { data: requestRow, error: fetchError } = await admin
      .from("profile_update_requests")
      .select("*")
      .eq("id", values.id)
      .maybeSingle();

    if (fetchError || !requestRow) {
      throw new Error(fetchError?.message ?? "Profile update request not found.");
    }

    const request = normalizeProfileUpdateRequest(requestRow as Record<string, unknown>);

    if (request.status !== "PENDING") {
      return;
    }

    const now = new Date().toISOString();

    if (values.status === "APPROVED") {
      const { error: profileError } = await admin
        .from("profiles")
        .update({
          phone: request.phone,
          address: request.address,
          nominee_name: request.nominee_name,
          nominee_phone: request.nominee_phone,
          nominee_nid: request.nominee_nid,
          nominee_relation: request.nominee_relation,
          updated_at: now
        })
        .eq("id", request.member_id);

      if (profileError) {
        throw new Error(profileError.message);
      }
    }

    const { error: updateError } = await admin
      .from("profile_update_requests")
      .update({
        status: values.status,
        reviewed_by: actor.id,
        reviewed_at: now,
        updated_at: now
      })
      .eq("id", request.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    await writeAuditLog({
      action: values.status === "APPROVED" ? "APPROVE_PROFILE_UPDATE" : "REJECT_PROFILE_UPDATE",
      tableName: "profile_update_requests",
      recordId: request.id,
      oldValue: request,
      newValue: { ...request, status: values.status, reviewed_by: actor.id, reviewed_at: now },
      performedBy: actor.id
    });

    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/admin/members");
  } catch (error) {
    throw new Error(actionError(error));
  }
}
