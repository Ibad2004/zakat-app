// For tests: a stand-in for the Next.js router with a history, so that links,
// router.push and the browser's Back button can be followed. A test file mocks
// next/navigation and next/link with it:
//
//   vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
//   vi.mock("next/link", async () => (await import("./test-router")).linkMock);
//
// It imports nothing that uses those modules, so the mocks can load it.
import type { ComponentProps } from "react";

const listeners = new Set<() => void>();
const tell = () => {
  // The address bar follows, as in a browser, so a page can read its #part.
  window.history.replaceState(null, "", router.path);
  listeners.forEach((listener) => listener());
};

export const router = {
  /** The pages visited, the current one last. */
  history: ["/"] as string[],
  get path(): string {
    return router.history[router.history.length - 1];
  },
  /** Opens a page as a fresh visit, with nothing before it. */
  start(path: string) {
    router.history = [path];
    tell();
  },
  push(path: string) {
    router.history = [...router.history, path];
    tell();
  },
  /** The browser's Back button. */
  back() {
    if (router.history.length > 1) router.history = router.history.slice(0, -1);
    tell();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export const navigationMock = {
  useRouter: () => ({ push: router.push, back: router.back }),
  useSearchParams: () => new URLSearchParams(router.path.split("?")[1]),
  usePathname: () => router.path.split(/[?#]/)[0],
};

export const linkMock = {
  default: ({ href, children, ...rest }: ComponentProps<"a">) => (
    <a
      {...rest}
      href={href}
      onClick={(event) => {
        event.preventDefault();
        router.push(String(href));
      }}
    >
      {children}
    </a>
  ),
};
