/**
 * The address waiting for a code, kept for this tab only: phones often reload the page while the person is away in
 * the mail app. The code itself is never kept.
 */
const KEY = "logta_recovery";
const listeners = new Set<() => void>();
let email: string | undefined;

export const recoveringEmail = {
  get() {
    if (email === undefined) {
      try { email = sessionStorage.getItem(KEY) ?? ""; } catch { email = ""; }
    }
    return email;
  },
  getOnServer: () => "",
  set(value: string) {
    email = value;
    try { if (value) sessionStorage.setItem(KEY, value); else sessionStorage.removeItem(KEY); } catch {}
    listeners.forEach((tell) => tell());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};
