import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminUsersPage } from "./admin-users-page";

const listAdminUsers = vi.fn();

vi.mock("@/services/admin", () => ({
  listAdminUsers: (...args: unknown[]) => listAdminUsers(...args),
}));

function renderPage(initial = "/admin/users") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initial]}>
        <Routes>
          <Route path="/admin/users" element={<AdminUsersPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AdminUsersPage", () => {
  beforeEach(() => {
    listAdminUsers.mockReset();
  });

  it("loads users and searches", async () => {
    listAdminUsers.mockResolvedValue({
      items: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          email: "alpha@example.com",
          fullName: "Alpha",
          role: "USER",
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creditBalance: 12,
        },
      ],
      page: 1,
      pageSize: 20,
      total: 1,
      totalPages: 1,
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText("alpha@example.com")).toBeInTheDocument();
    await user.clear(screen.getByTestId("admin-user-search"));
    await user.type(screen.getByTestId("admin-user-search"), "alpha");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() => {
      expect(listAdminUsers).toHaveBeenCalled();
    });
  });

  it("shows empty state", async () => {
    listAdminUsers.mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 1,
    });
    renderPage();
    expect(await screen.findByTestId("admin-users-empty")).toBeInTheDocument();
  });
});
