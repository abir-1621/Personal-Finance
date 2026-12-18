"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createExtraDepositAction } from "@/app/actions/deposits";
import { SubmitButton } from "@/components/submit-button";
import { useActionToast } from "@/components/toast-provider";
import { formatCurrency } from "@/lib/format";
import { formatBytes, optimizeReceiptImage } from "@/lib/receipt-client";
import { RECEIPT_ACCEPT } from "@/lib/receipts";
import { dateToday } from "@/lib/utils";
import type { ShareIncrease } from "@/lib/types";

type ExtraDepositFormProps = {
  shareIncrease: ShareIncrease;
  currency: string;
  returnTo?: string;
};

export function ExtraDepositForm({ shareIncrease, currency, returnTo = "/deposits/history" }: ExtraDepositFormProps) {
  const [optimizedReceipt, setOptimizedReceipt] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptMessage, setReceiptMessage] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const localPreviewRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [state, action] = useActionState(async (previousState: { error?: string; success?: string }, formData: FormData) => {
    if (optimizedReceipt) {
      formData.set("receipt", optimizedReceipt, optimizedReceipt.name);
    }

    return createExtraDepositAction(previousState, formData);
  }, {});
  useActionToast(state);

  useEffect(() => {
    return () => {
      if (localPreviewRef.current) {
        URL.revokeObjectURL(localPreviewRef.current);
      }
    };
  }, []);

  return (
    <form
      action={action}
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-4"
      onSubmit={(event) => {
        if (isOptimizing) {
          event.preventDefault();
          setReceiptMessage("Please wait for receipt optimization to finish.");
        }
      }}
    >
      <input type="hidden" name="share_increase_id" value={shareIncrease.id} />
      <input type="hidden" name="return_to" value={returnTo} />
      {state.error ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>
      ) : null}

      <div className="grid gap-3 rounded-lg border border-teal-200 bg-teal-50/50 p-4 sm:grid-cols-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-normal text-slate-500">Added shares</p>
          <p className="mt-1 text-sm font-semibold text-slate-950">
            +{shareIncrease.added_shares} ({shareIncrease.previous_shares} → {shareIncrease.new_shares})
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-normal text-slate-500">Per-share catch-up</p>
          <p className="mt-1 text-sm font-semibold text-slate-950">
            {formatCurrency(shareIncrease.per_share_baseline, currency)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-normal text-slate-500">Locked extra amount</p>
          <p className="mt-1 text-sm font-semibold text-teal-800">
            {formatCurrency(shareIncrease.required_amount, currency)}
          </p>
        </div>
      </div>

      <label className="block space-y-2">
        <span className="form-label">Deposit date</span>
        <input className="form-input" name="deposit_date" type="date" defaultValue={dateToday()} required />
      </label>

      <label className="block space-y-2">
        <span className="form-label">Note</span>
        <textarea
          className="form-input min-h-20 resize-y"
          name="note"
          placeholder={`Catch-up deposit for +${shareIncrease.added_shares} added share(s)`}
          maxLength={500}
        />
      </label>

      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
        <div className="flex flex-col gap-1">
          <span className="form-label">Receipt image</span>
          <p className="text-sm text-slate-500">Optional. Submitted with Pending status for admin approval.</p>
        </div>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-5 text-center transition hover:border-teal-300 hover:bg-teal-50">
          <ImagePlus className="h-6 w-6 text-teal-700" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-800">Choose receipt image</span>
          <span className="text-xs text-slate-500">JPEG, PNG, or WebP up to 6 MB after optimization</span>
          <input
            ref={fileInputRef}
            className="sr-only"
            name="receipt"
            type="file"
            accept={RECEIPT_ACCEPT}
            onChange={handleReceiptChange}
          />
        </label>
        {isOptimizing ? (
          <div className="flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Optimizing receipt image for fast upload...</span>
          </div>
        ) : receiptMessage ? (
          <p className="text-sm text-slate-500">{receiptMessage}</p>
        ) : null}
        {receiptPreview ? (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={receiptPreview} alt="Receipt preview" className="max-h-64 w-full object-contain" />
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 p-3">
              <button type="button" className="btn-secondary min-h-8 px-3 py-1" onClick={clearSelectedReceipt}>
                <X className="h-4 w-4" aria-hidden="true" />
                Clear selected image
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <SubmitButton
        pendingLabel="Submitting extra deposit"
        pendingDescription={
          optimizedReceipt
            ? "Uploading your receipt photo and saving the extra catch-up deposit..."
            : "Saving your extra catch-up deposit..."
        }
        disabled={isOptimizing}
      >
        {isOptimizing ? "Optimizing photo..." : "Submit pending extra deposit"}
      </SubmitButton>
    </form>
  );

  async function handleReceiptChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      clearSelectedReceipt();
      return;
    }

    if (!file.type.startsWith("image/")) {
      setReceiptMessage("Choose a receipt image file.");
      setOptimizedReceipt(null);
      return;
    }

    setIsOptimizing(true);
    setReceiptMessage("Optimizing receipt image...");

    try {
      const optimized = await optimizeReceiptImage(file);
      setOptimizedReceipt(optimized);
      setLocalPreview(optimized);
      setReceiptMessage(
        optimized.size < file.size
          ? `Optimized from ${formatBytes(file.size)} to ${formatBytes(optimized.size)}.`
          : `Ready to upload: ${formatBytes(optimized.size)}.`
      );
    } catch {
      setOptimizedReceipt(file);
      setLocalPreview(file);
      setReceiptMessage(`Using original image: ${formatBytes(file.size)}.`);
    } finally {
      setIsOptimizing(false);
    }
  }

  function setLocalPreview(file: File) {
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    localPreviewRef.current = nextUrl;
    setReceiptPreview(nextUrl);
  }

  function clearSelectedReceipt() {
    setOptimizedReceipt(null);
    setReceiptPreview(null);
    setReceiptMessage(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = null;
    }
  }
}
