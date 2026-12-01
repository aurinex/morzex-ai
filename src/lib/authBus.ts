export type AuthMode = "login" | "register";

export function openAuth(mode: AuthMode) {
  window.dispatchEvent(new CustomEvent<AuthMode>("vitrina:auth-open", { detail: mode }));
}

export function notifyAuthChanged() {
  window.dispatchEvent(new Event("vitrina:auth-changed"));
}
