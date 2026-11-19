import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { LoginPage } from "./login-page";

vi.mock("@/app/auth-context", () => ({
  useAuth: () => ({
    setUser: vi.fn(),
    user: null,
    loading: false,
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/services/auth", () => ({
  login: vi.fn(),
}));

describe("LoginPage", () => {
  it("renders form fields and validates empty submit", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /sign in/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findAllByText(/invalid/i)).not.toHaveLength(0);
  });
});
