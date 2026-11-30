import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import Home from "@/app/page";

afterEach(cleanup);

test("home page shows the app name and subtitle", () => {
  render(<Home />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Zakat");
  expect(screen.getByText("Calculate your zakat, the right way")).toBeDefined();
});
