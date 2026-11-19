import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AdminRoute } from "@/routes/admin-route";

const authState = vi.hoisted(() => ({
  user: null as null | { role: string; email: string },
  loading: false,
}));

vi.mock("@/app/auth-context", () => ({
  useAuth: () => ({
    user: authState.user,
    loading: authState.loading,
    refresh: vi.fn(),
    setUser: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe("AdminRoute", () => {
  it("redirects USER to /admin/login", () => {
    authState.loading = false;
    authState.user = { role: "USER", email: "user@example.com" };
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin/login" element={<div>Admin login page</div>} />
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<div>Admin secret</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Admin login page")).toBeInTheDocument();
    expect(screen.queryByText("Admin secret")).not.toBeInTheDocument();
  });

  it("renders outlet for ADMIN role", () => {
    authState.loading = false;
    authState.user = { role: "ADMIN", email: "admin@example.com" };
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin/login" element={<div>Admin login page</div>} />
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<div>Admin secret</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Admin secret")).toBeInTheDocument();
  });
});
