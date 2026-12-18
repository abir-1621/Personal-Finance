import { MAX_RECEIPT_BYTES } from "@/lib/receipts";

export async function optimizeReceiptImage(file: File) {
  if (file.size <= MAX_RECEIPT_BYTES && file.type === "image/webp") {
    return file;
  }

  const image = await loadImage(file);
  const maxDimension = 2000;
  const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { alpha: false });

  if (!context) {
    return file;
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);

  const outputType = "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outputType, 0.86));

  if (!blob) {
    return file;
  }

  if (blob.size >= file.size && file.size <= MAX_RECEIPT_BYTES) {
    return file;
  }

  return new File([blob], replaceExtension(file.name, "jpg"), {
    type: outputType,
    lastModified: Date.now()
  });
}

async function loadImage(file: File) {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function replaceExtension(name: string, extension: string) {
  return `${name.replace(/\.[^.]+$/, "") || "receipt"}.${extension}`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
