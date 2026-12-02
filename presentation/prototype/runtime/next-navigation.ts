// Stand-in for "next/navigation" in the prototype bundle.
import { navigate, usePath } from "./router";

export function usePathname(): string {
  return usePath();
}

const router = {
  push: (href: string) => navigate(href),
  replace: (href: string) => navigate(href),
  back: () => window.history.back(),
  forward: () => window.history.forward(),
  refresh: () => {},
  prefetch: () => {},
};

export function useRouter() {
  return router;
}

export function useSearchParams(): URLSearchParams {
  return new URLSearchParams(window.location.hash.split("?")[1] ?? "");
}
