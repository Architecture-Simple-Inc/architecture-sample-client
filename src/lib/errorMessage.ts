/**
 * The message to show for a failed request or upload: the API's own message
 * when it sent one (RTK Query puts the body on `data`), else the error's
 * message, else the fallback.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === "object") {
      const message = (data as { message?: unknown }).message;
      if (typeof message === "string" && message) return message;
      if (Array.isArray(message) && typeof message[0] === "string") return message[0];
    }
    const own = (error as { message?: unknown }).message;
    if (typeof own === "string" && own) return own;
  }
  return fallback;
}
