import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/** Единая логика для всех кнопок, связанных с генерацией.
 *
 *  Состояние и запросы общие на страницу: раньше каждый компонент дергал
 *  /api/auth/me и /api/demo/available (на лендинге это 8 запросов), теперь — два.
 */
type CtaState = { authed: boolean; demoAvailable: boolean };

let state: CtaState = { authed: false, demoAvailable: true };
let started = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<(s: CtaState) => void>();

function emit() {
  for (const listener of listeners) listener(state);
}

function load(force = false): Promise<void> {
  if (inflight) return inflight;
  if (started && !force) return Promise.resolve();
  started = true;
  inflight = Promise.all([
    api
      .me()
      .then((u) => {
        state = { ...state, authed: Boolean(u) };
      })
      .catch(() => {
        state = { ...state, authed: false };
      }),
    api
      .demoAvailable()
      .then((r) => {
        state = { ...state, demoAvailable: r.available };
      })
      .catch(() => undefined),
  ]).then(() => {
    inflight = null;
    emit();
  });
  return inflight;
}

if (typeof window !== "undefined") {
  window.addEventListener("vitrina:auth-changed", () => {
    void load(true);
  });
}

export function useCta() {
  const [s, setS] = useState<CtaState>(state);

  useEffect(() => {
    listeners.add(setS);
    void load();
    setS(state);
    return () => {
      listeners.delete(setS);
    };
  }, []);

  return {
    authed: s.authed,
    demoAvailable: s.demoAvailable,
    // «Создать карточку»: пока демо доступно — в демо; иначе в кабинет или регистрацию
    createCard: s.demoAvailable ? "#demo" : s.authed ? "/account" : "/register",
    // покупка комплекта — только через аккаунт
    fullSet: s.authed ? "/account" : "/register",
    pricing: s.authed ? "/account" : "/register",
  };
}
