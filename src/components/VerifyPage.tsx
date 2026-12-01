import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function VerifyPage() {
  const [state, setState] = useState<"loading" | "ok" | "err">("loading");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") || "";
    if (!token) { setState("err"); setMsg("В ссылке нет токена"); return; }
    api.verifyEmail(token)
      .then(() => setState("ok"))
      .catch((e) => { setState("err"); setMsg(e instanceof Error ? e.message : "Ошибка"); });
  }, []);

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b-2 border-ink">
        <div className="container-x flex h-14 items-center justify-between">
          <a href="/" className="font-display text-[17px]">morzex</a>
          <a href="/account" className="btn btn-ghost btn-sm">Кабинет</a>
        </div>
      </header>
      <main className="container-x flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <div className="w-[min(28rem,100%)] rounded-md border-2 border-ink bg-surface p-6 text-center shadow-[6px_6px_0_var(--ink)]">
          {state === "loading" && <p className="text-fg-muted">Проверяем ссылку…</p>}
          {state === "ok" && (
            <>
              <span className="mx-auto grid size-12 place-items-center rounded-full border-2 border-ink bg-accent-2 text-[1.25rem]">✓</span>
              <h1 className="mt-4 font-display text-[1.375rem] font-bold">Почта подтверждена</h1>
              <p className="mt-2 text-[0.875rem] text-fg-muted">Теперь доступны покупки и оплата в кабинете.</p>
              <a href="/account" className="btn btn-primary btn-sm mt-4">Перейти в кабинет</a>
            </>
          )}
          {state === "err" && (
            <>
              <span className="mx-auto grid size-12 place-items-center rounded-full border-2 border-ink bg-danger/20 text-[1.25rem]">!</span>
              <h1 className="mt-4 font-display text-[1.375rem] font-bold">Ссылка не сработала</h1>
              <p className="mt-2 text-[0.875rem] text-fg-muted">{msg}</p>
              <a href="/account" className="btn btn-ghost btn-sm mt-4">В кабинет — запросить новую</a>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
