"use client";

import { useMemo, useState } from "react";
import { Check, Clipboard, MessageCircle } from "lucide-react";
import { useToast } from "@/components/toast-provider";
import { cn } from "@/lib/utils";

export type MonthRemainingGroup = {
  month: string;
  monthLabel: string;
  members: Array<{
    name: string;
    amount: string;
  }>;
};

export type ExtraRemainingItem = {
  name: string;
  addedShares: number;
  amount: string;
};

type WhatsAppReminderProps = {
  monthGroups: MonthRemainingGroup[];
  extraRemaining?: ExtraRemainingItem[];
};

export function WhatsAppReminder({ monthGroups, extraRemaining = [] }: WhatsAppReminderProps) {
  const toast = useToast();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const message = useMemo(
    () => buildReminderMessage(monthGroups, extraRemaining),
    [monthGroups, extraRemaining]
  );
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
  const hasAny = monthGroups.some((group) => group.members.length > 0) || extraRemaining.length > 0;

  if (!hasAny) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-secondary min-h-9 px-3 py-1.5" onClick={copyMessage}>
        {copyState === "copied" ? (
          <Check className="h-4 w-4 text-teal-700" aria-hidden="true" />
        ) : (
          <Clipboard className="h-4 w-4" aria-hidden="true" />
        )}
        {copyState === "copied" ? "Copied" : "Copy message"}
      </button>
      <a className="btn-primary min-h-9 px-3 py-1.5" href={whatsappUrl} target="_blank" rel="noreferrer">
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Open WhatsApp
      </a>
      <p
        className={cn(
          "basis-full text-xs text-slate-500",
          copyState === "copied" && "text-teal-700",
          copyState === "failed" && "text-red-600"
        )}
      >
        {copyState === "failed"
          ? "Copy was blocked by the browser. Open WhatsApp and copy the list from the table."
          : "WhatsApp opens with the message ready; choose the group and send it there."}
      </p>
    </div>
  );

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopyState("copied");
      toast?.success("WhatsApp reminder copied to clipboard.");
    } catch {
      setCopyState("failed");
      toast?.error("Copy blocked by browser. Use Open WhatsApp instead.");
    }

    window.setTimeout(() => setCopyState("idle"), 2200);
  }
}

function buildReminderMessage(monthGroups: MonthRemainingGroup[], extraRemaining: ExtraRemainingItem[]) {
  const sections: string[] = ["Friends & Fund — Remaining Deposits Reminder"];

  for (const group of monthGroups) {
    if (!group.members.length) {
      continue;
    }

    sections.push("");
    sections.push(`${group.monthLabel} (${group.members.length} remaining):`);
    group.members.forEach((member, index) => {
      sections.push(`${index + 1}. ${member.name} - ${member.amount}`);
    });
  }

  if (extraRemaining.length) {
    sections.push("");
    sections.push(`Extra Share Catch-Up Deposits (${extraRemaining.length} remaining):`);
    extraRemaining.forEach((item, index) => {
      sections.push(`${index + 1}. ${item.name} (+${item.addedShares} share${item.addedShares === 1 ? "" : "s"}) - ${item.amount}`);
    });
  }

  sections.push("");
  sections.push("Please submit your remaining deposit(s) when you can. Thank you.");

  return sections.join("\n");
}
