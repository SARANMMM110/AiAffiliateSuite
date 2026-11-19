import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("shows loading label", () => {
    render(<Button loading>Save</Button>);
    expect(screen.getByRole("button")).toHaveTextContent("Please wait…");
  });
});
