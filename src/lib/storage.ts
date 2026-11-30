const memoryLocal = new Map<string, string>();
const memorySession = new Map<string, string>();

/** Reads from localStorage, falling back to an in-memory map if site storage is denied. */
export function safeLocalGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryLocal.get(key) ?? null;
  }
}

/** Writes to localStorage, falling back to an in-memory map if site storage is denied. */
export function safeLocalSet(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryLocal.set(key, value);
  }
}

/** Removes a key from localStorage, clearing any in-memory fallback copy too. */
export function safeLocalRemove(key: string): void {
  if (typeof window === "undefined") return;
  memoryLocal.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors in restricted WebViews or private browsing
  }
}

/** Reads from sessionStorage, falling back to an in-memory map if site storage is denied. */
export function safeSessionGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return memorySession.get(key) ?? null;
  }
}

/** Writes to sessionStorage, falling back to an in-memory map if site storage is denied. */
export function safeSessionSet(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    memorySession.set(key, value);
  }
}

const STORAGE_OR_COOKIE_ERROR_RE =
  /localStorage|sessionStorage|Access is denied for this document|The operation is insecure|SecurityError|cookie/i;

/** Formats auth errors into user-friendly guidance when browser storage or cookies are blocked. */
export function formatAuthError(err: unknown, fallback: string): string {
  const message =
    err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string"
      ? (err as { message: string }).message
      : "";

  if (message && STORAGE_OR_COOKIE_ERROR_RE.test(message)) {
    return "Your browser is blocking cookies or site storage. Please open GuessWhat directly in Chrome or Safari and allow cookies to continue.";
  }

  return message || fallback;
}
