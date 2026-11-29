import { API_BASE, getAuthHeaders } from "@/lib/api";

/** Sends one PDF or photo as the raw body; the server checks its type from its first bytes and its size against 5 MB. */
export async function sendFile(path: string, file: File) {
  if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type)) throw new Error("Choose a PDF, JPG or PNG file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("The file is larger than 5 MB.");
  const base = (await getAuthHeaders()) as Record<string, string>;
  const res = await fetch(`${API_BASE}${path}`, { method: "POST", headers: { Authorization: base.Authorization ?? "", "Content-Type": file.type, "x-file-name": encodeURIComponent(file.name) }, body: file });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Upload failed (${res.status}).`);
}
