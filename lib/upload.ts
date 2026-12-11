// Browser-side helpers: shrink big phone photos before upload, then POST to our API.
const MAX_SIDE = 2000;
const MAX_BYTES = 4 * 1024 * 1024;

async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < MAX_BYTES) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob: Blob = await new Promise((ok) => canvas.toBlob((b) => ok(b!), "image/jpeg", 0.88));
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export async function postFile<T>(url: string, original: File): Promise<T> {
  const file = await shrinkImage(original);
  if (file.size > MAX_BYTES) throw new Error(`${original.name} is over 4 MB. Please upload a smaller file.`);
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(url, { method: "POST", body });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error;
    throw new Error(msg || `Upload failed (${res.status}). Please try again.`);
  }
  return data as T;
}
