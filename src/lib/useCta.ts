import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/** Единая логика для всех кнопок, связанных с генерацией. */
export function useCta() {
  const [authed, setAuthed] = useState(false);
  const [demoAvailable, setDemoAvailable] = useState(true);

  useEffect(() => {
    const load = () => {
      api.me().then((u) => setAuthed(Boolean(u))).catch(() => setAuthed(false));
      api.demoAvailable().then((r) => setDemoAvailable(r.available)).catch(() => {});
    };
    load();
    window.addEventListener("vitrina:auth-changed", load);
    return () => window.removeEventListener("vitrina:auth-changed", load);
  }, []);

  return {
    authed,
    demoAvailable,
    // «Создать карточку»: пока демо доступно — в демо; иначе в кабинет или регистрацию
    createCard: demoAvailable ? "#demo" : authed ? "/account" : "/register",
    // покупка комплекта — только через аккаунт
    fullSet: authed ? "/account" : "/register",
    pricing: authed ? "/account" : "/register",
  };
}
