export type Toast = { id: number; text: string; tone: "success" | "error" };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const set = (next: Toast[]) => {
  toasts = next;
  listeners.forEach((listener) => listener());
};
const NONE: Toast[] = [];

/** Short messages shown over the page. Errors stay longer because they usually need a decision. */
export function showToast(text: string, tone: Toast["tone"] = "success") {
  const id = nextId++;
  set([...toasts.filter((toast) => toast.text !== text), { id, text, tone }].slice(-3));
  setTimeout(() => dismissToast(id), tone === "error" ? 7000 : 4000);
}
export const dismissToast = (id: number) => set(toasts.filter((toast) => toast.id !== id));
export const toastStore = {
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  get: () => toasts,
  getOnServer: () => NONE,
};
