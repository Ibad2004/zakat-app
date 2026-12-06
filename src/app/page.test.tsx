import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import Home from "@/app/page";

afterEach(cleanup);

test("home page shows the headline and the line under it", () => {
  render(<Home />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Work out your zakat. See the rule behind every number.",
  );
  expect(screen.getByText(/^Hanafi rules for Pakistan./)).toBeDefined();
});
