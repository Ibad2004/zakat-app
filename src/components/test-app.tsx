// For tests: Home, the Calculate page and the result, as the stand-in router in
// test-router.tsx says.
import { useSyncExternalStore, type ReactNode } from "react";
import Home from "@/app/page";
import { CalculateScreen } from "./CalculateScreen";
import { router } from "./test-router";

export { router };

/** Home, the Calculate page and the result, as the router says. */
export function TestApp({ result = <h1>Result</h1> }: { result?: ReactNode }) {
  const path = useSyncExternalStore(router.subscribe, () => router.path);
  const route = path.split(/[?#]/)[0];
  if (route === "/calculate") return <CalculateScreen />;
  if (route === "/result") return <>{result}</>;
  return <Home />;
}
