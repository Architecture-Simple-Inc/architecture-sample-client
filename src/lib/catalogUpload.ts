import type { UploadSignature } from "@/types/catalog";

export interface DirectUploadResult {
  publicId: string;
  resourceType: "raw" | "image" | "video";
  bytes: number;
  secureUrl: string;
}

/**
 * Send a file straight from the browser to Cloudinary using a signature from
 * the API. Videos and plan files can be hundreds of megabytes, which the API
 * would otherwise have to hold in memory; this way only the resulting public
 * ID travels through it. XHR rather than fetch so the form can show progress.
 */
export function uploadToCloudinary(
  file: File,
  sig: UploadSignature,
  onProgress?: (percent: number) => void,
): Promise<DirectUploadResult> {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append("file", file);
    body.append("api_key", sig.apiKey);
    body.append("timestamp", String(sig.timestamp));
    body.append("signature", sig.signature);
    body.append("folder", sig.folder);
    body.append("type", sig.type);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", sig.uploadUrl);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      let json: {
        public_id?: string;
        resource_type?: DirectUploadResult["resourceType"];
        bytes?: number;
        secure_url?: string;
        error?: { message?: string };
      } | null = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        /* handled below */
      }
      if (xhr.status >= 200 && xhr.status < 300 && json?.public_id) {
        resolve({
          publicId: json.public_id,
          resourceType: json.resource_type ?? "raw",
          bytes: json.bytes ?? 0,
          secureUrl: json.secure_url ?? "",
        });
      } else {
        reject(
          new Error(
            json?.error?.message ||
              `Upload failed (${xhr.status || "network error"})`,
          ),
        );
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed: network error"));
    xhr.send(body);
  });
}

/** "12.4 MB" */
export function formatBytes(bytes: number) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/** USD with cents: 20 -> "$20.00" */
export const formatUsd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
