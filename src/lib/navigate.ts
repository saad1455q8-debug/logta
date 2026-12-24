/** Loads the page from scratch, so pages cached for the previous account are dropped on sign-in and sign-out. */
export const fullNavigate = (path: string) => window.location.assign(path);
