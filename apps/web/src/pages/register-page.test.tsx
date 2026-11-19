import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { RegisterPage } from "./register-page";

vi.mock("@/app/auth-context", () => ({
  useAuth: () => ({
    setUser: vi.fn(),
    user: null,
    loading: false,
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe("RegisterPage", () => {
  it("renders registration fields", () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: /create account/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });
});
