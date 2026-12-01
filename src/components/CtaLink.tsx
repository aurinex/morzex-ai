import type { ReactNode } from "react";
import { openAuth } from "@/lib/authBus";

/** Ссылка, которая для /login и /register открывает диалог вместо перехода. */
export function CtaLink({ href, className, children, onClick }: {
  href: string; className?: string; children: ReactNode; onClick?: () => void;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        onClick?.();
        if (href === "/login" || href === "/register") {
          e.preventDefault();
          openAuth(href === "/login" ? "login" : "register");
        }
      }}
    >
      {children}
    </a>
  );
}
