import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BonusStudioPage } from "./bonus-studio-page";

const listBonuses = vi.fn();
const getBonusStats = vi.fn();
const createBonus = vi.fn();

vi.mock("@/services/bonuses", () => ({
  listBonuses: (...a: unknown[]) => listBonuses(...a),
  getBonusStats: (...a: unknown[]) => getBonusStats(...a),
  createBonus: (...a: unknown[]) => createBonus(...a),
  duplicateBonus: vi.fn(),
  deleteBonus: vi.fn(),
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/app/bonuses"]}>
        <Routes>
          <Route path="/app/bonuses" element={<BonusStudioPage />} />
          <Route path="/app/bonuses/:bonusId" element={<p>editor-route</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const bonus = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Quick-start checklist",
  shortDescription: "One page",
  category: null,
  coverImageUrl: null,
  bonusValue: 27,
  originalValue: null,
  bonusType: "CHECKLIST",
  deliveryType: "DOWNLOAD",
  status: "PUBLISHED",
  slug: "quick-start",
  resourceCount: 1,
  campaignCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe("BonusStudioPage", () => {
  beforeEach(() => {
    listBonuses.mockReset();
    getBonusStats.mockReset();
    createBonus.mockReset();
  });

  it("shows stats totals and bonus rows from the API", async () => {
    getBonusStats.mockResolvedValue({
      total: 4,
      published: 2,
      draft: 1,
      archived: 1,
      attachedToCampaigns: 3,
    });
    listBonuses.mockResolvedValue({
      items: [bonus],
      page: 1,
      pageSize: 12,
      total: 1,
      totalPages: 1,
    });

    renderPage();

    expect(await screen.findByText("Quick-start checklist")).toBeInTheDocument();
    expect(screen.getByTestId("bonus-studio")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("bonus-stats")).toHaveTextContent("4"));
    expect(screen.getByTestId("bonus-stats")).toHaveTextContent("Total");
    expect(screen.getByTestId("status-badge")).toHaveTextContent("PUBLISHED");
  });

  it("shows an empty state with a create CTA and navigates after creating", async () => {
    getBonusStats.mockResolvedValue({
      total: 0,
      published: 0,
      draft: 0,
      archived: 0,
      attachedToCampaigns: 0,
    });
    listBonuses.mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 12,
      total: 0,
      totalPages: 1,
    });
    createBonus.mockResolvedValue({ ...bonus, id: "22222222-2222-4222-8222-222222222222" });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByTestId("bonus-empty")).toBeInTheDocument();
    await user.click(screen.getByTestId("bonus-empty-create"));
    await waitFor(() => expect(createBonus).toHaveBeenCalled());
    expect(await screen.findByText("editor-route")).toBeInTheDocument();
  });
});
