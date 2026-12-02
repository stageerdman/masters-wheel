// Entry of the prototype bundle. Import order matters: seed the file
// system, install the Tauri mock, add the canned AI, then load the real
// app (its own layout tree and route pages from src/app).
import "./boot";
import "../../loop-video/rig/tauri-mock.js";
import "./persist";
import "./ai";
import "@/app/globals.css";
import { createRoot } from "react-dom/client";
import { AIAssistant } from "@/elements/AIAssistant/AIAssistant";
import { AIAssistantVisibilityProvider } from "@/elements/AIAssistant/AIAssistant.context";
import { AppHeader } from "@/elements/AppHeader/AppHeader";
import { HeaderActionsProvider } from "@/elements/AppHeader/AppHeader.context";
import { SpacesProvider } from "@/lib/spaces";
import Home from "@/app/page";
import PerformanceReviewPage from "@/app/performance-review/page";
import TrainingPage from "@/app/training/page";
import ChatRoute from "@/app/chat/page";
import AgentsPage from "@/app/agents/page";
import SettingsPage from "@/app/settings/page";
import { navigate, usePath } from "./router";

const ROUTES: Record<string, () => React.JSX.Element> = {
  "/": Home,
  "/performance-review": PerformanceReviewPage,
  "/training": TrainingPage,
  "/chat": ChatRoute,
  "/agents": AgentsPage,
  "/settings": SettingsPage,
};

(window as unknown as { __PROTO_NAV__: (href: string) => void }).__PROTO_NAV__ = navigate;

// Same tree as src/app/layout.tsx's <body>. Keyed by route so each page
// mounts fresh, like a page load in the real app.
function App() {
  const path = usePath();
  const Page = ROUTES[path] ?? Home;
  return (
    <SpacesProvider>
      <AIAssistantVisibilityProvider>
        <HeaderActionsProvider key={path}>
          <AppHeader />
          <Page />
        </HeaderActionsProvider>
        <AIAssistant />
      </AIAssistantVisibilityProvider>
    </SpacesProvider>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
