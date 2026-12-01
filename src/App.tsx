import { useCallback, useEffect, useState } from "react";
import { Toaster } from "sonner";
import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Ticker } from "@/components/Ticker";
import { Stats } from "@/components/Stats";
import { SlidesStrip } from "@/components/SlidesStrip";
import { Spotlight } from "@/components/Spotlight";
import { useMagnetic } from "@/components/Magnetic";
import { Demo } from "@/components/Demo";
import { Funnel } from "@/components/Funnel";
import { Styles } from "@/components/Styles";
import { Showcase } from "@/components/Showcase";
import { How } from "@/components/How";
import { Pricing } from "@/components/Pricing";
import { Faq } from "@/components/Faq";
import { Footer } from "@/components/Footer";
import { Admin } from "@/components/Admin";
import { Privacy } from "@/components/Privacy";
import { CookieNotice } from "@/components/CookieNotice";
import { AuthPage } from "@/components/AuthPage";
import { AccountPage } from "@/components/AccountPage";
import { VerifyPage } from "@/components/VerifyPage";

type Theme = "dark" | "light";

export default function App() {
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem("vitrina-theme") === "light" ? "light" : "dark"
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("vitrina-theme", theme);
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);

  useMagnetic();

  const path = window.location.pathname.replace(/\/+$/, "");


  if (path === "/login") {
    return (<><AuthPage mode="login" /><Toaster theme={theme} position="bottom-right" /></>);
  }

  if (path === "/register") {
    return (<><AuthPage mode="register" /><Toaster theme={theme} position="bottom-right" /></>);
  }

  if (path === "/verify") {
    return (<><VerifyPage /><Toaster theme={theme} position="bottom-right" /></>);
  }

  if (path === "/account") {
    return (<><AccountPage /><Toaster theme={theme} position="bottom-right" /></>);
  }

  if (path === "/privacy") {
    return (<><Privacy /><Toaster theme={theme} position="bottom-right"
      toastOptions={{ style: { background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)" } }} /></>);
  }

  if (path === "/admin") {
    return (
      <>
        <Admin />
        <Toaster theme={theme} position="bottom-right"
          toastOptions={{ style: { background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)" } }} />
      </>
    );
  }

  return (
    <div className="grain">
      <Spotlight />
      <Nav theme={theme} onToggleTheme={toggle} />
      <main>
        <Hero />
        <Ticker items={["6 изображений из одного фото","48 стилей","3 генерации бесплатно","40 секунд на комплект","WB · Ozon · Яндекс Маркет"]} tone="lime" />
        <Showcase />
        <Demo />
        <Stats />
        <Styles />
        <Ticker items={["автоописание по фото","39 категорий","уточняющие вопросы","характеристики на плашках","3:4.5 без обрезки"]} tone="pink" reverse speed={42} compact />
        <SlidesStrip />
        <Funnel />
        <How />
        <Ticker items={["без дизайнера","без фотостудии","без подписки","A/B обложек","экспорт ZIP"]} tone="pink" reverse speed={38} compact />
        <Pricing />
        <Faq />
        <Footer />
      <CookieNotice />
      </main>
      <Toaster theme={theme} position="bottom-right"
        toastOptions={{ style: { background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)" } }} />
    </div>
  );
}