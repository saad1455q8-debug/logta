/**
 * An address waiting for an emailed code, kept for this tab only: phones often reload the page while the person is
 * away in the mail app. The code itself, and any password, is never kept.
 */
function waitingEmail(key: string) {
  const listeners = new Set<() => void>();
  let email: string | undefined;
  return {
    get() {
      if (email === undefined) {
        try { email = sessionStorage.getItem(key) ?? ""; } catch { email = ""; }
      }
      return email;
    },
    getOnServer: () => "",
    set(value: string) {
      email = value;
      try { if (value) sessionStorage.setItem(key, value); else sessionStorage.removeItem(key); } catch {}
      listeners.forEach((tell) => tell());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export const recoveringEmail = waitingEmail("logta_recovery");
export const confirmingEmail = waitingEmail("logta_confirm");
