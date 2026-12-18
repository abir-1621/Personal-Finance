import type { SupabaseClient } from "@supabase/supabase-js";
import type { Deposit } from "@/lib/types";

export const RECEIPT_BUCKET = "deposit-receipts";
export const MAX_RECEIPT_BYTES = 6 * 1024 * 1024;
export const RECEIPT_ACCEPT = "image/jpeg,image/png,image/webp";

export async function getReceiptUrl(client: SupabaseClient, path: string | null) {
  if (!path) {
    return null;
  }

  const { data, error } = await client.storage.from(RECEIPT_BUCKET).createSignedUrl(path, 10 * 60);

  if (error) {
    return null;
  }

  return data.signedUrl;
}

export async function getReceiptUrlMap(client: SupabaseClient, deposits: Deposit[]) {
  const result = new Map<string, string | null>();
  const withPaths = deposits.filter((deposit): deposit is Deposit & { receipt_path: string } => Boolean(deposit.receipt_path));

  if (!withPaths.length) {
    return result;
  }

  const uniquePaths = Array.from(new Set(withPaths.map((deposit) => deposit.receipt_path)));
  const { data, error } = await client.storage.from(RECEIPT_BUCKET).createSignedUrls(uniquePaths, 10 * 60);

  if (error || !data) {
    return result;
  }

  const pathToUrl = new Map<string, string | null>();
  data.forEach((item, index) => {
    const path = item.path ?? uniquePaths[index];
    if (path) {
      pathToUrl.set(path, item.signedUrl ?? null);
    }
  });

  for (const deposit of withPaths) {
    result.set(deposit.id, pathToUrl.get(deposit.receipt_path) ?? null);
  }

  return result;
}
