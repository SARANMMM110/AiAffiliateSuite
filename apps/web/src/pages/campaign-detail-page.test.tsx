import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CampaignDetailPage } from "./campaign-detail-page";

const api = {
  getCampaign: vi.fn(),
  listCampaignAssets: vi.fn(),
  getCampaignReadiness: vi.fn(),
  getCampaignAnalytics: vi.fn(),
};

vi.mock("@/services/campaigns", () => ({
  getCampaign: (...a: unknown[]) => api.getCampaign(...a),
  listCampaignAssets: (...a: unknown[]) => api.listCampaignAssets(...a),
  getCampaignReadiness: (...a: unknown[]) => api.getCampaignReadiness(...a),
  getCampaignAnalytics: (...a: unknown[]) => api.getCampaignAnalytics(...a),
  updateCampaign: vi.fn(),
  changeCampaignStatus: vi.fn(),
  duplicateCampaign: vi.fn(),
  deleteCampaign: vi.fn(),
  detachCampaignAsset: vi.fn(),
  attachCampaignAsset: vi.fn(),
  recordCampaignEvent: vi.fn(),
  listCampaignActivity: vi.fn(),
}));

const campaign = {
  id: "33333333-3333-4333-8333-333333333333",
  projectId: null,
  name: "Spring launch",
  description: null,
  objective: null,
  campaignType: null,
  targetAudience: null,
  marketNiche: null,
  status: "ACTIVE",
  startDate: null,
  endDate: null,
  productName: null,
  productDescription: null,
  vendorName: null,
  affiliateUrl: null,
  trackingUrl: null,
  productPrice: null,
  commissionInfo: null,
  offerDetails: null,
  promotionalNotes: null,
  coreAngle: null,
  mainBenefit: null,
  usp: null,
  primaryMessage: null,
  callToAction: null,
  trafficSources: [],
  promotionalStrategy: null,
  notes: null,
  assetCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe("CampaignDetailPage", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.getCampaign.mockResolvedValue(campaign);
    api.listCampaignAssets.mockResolvedValue([]);
    api.getCampaignReadiness.mockResolvedValue({
      campaignId: campaign.id,
      status: "ACTIVE",
      canActivate: true,
      ready: false,
      missingRequired: [],
      missingRecommended: ["link"],
      missingOptional: [],
      checks: [],
      evaluatedAt: new Date().toISOString(),
    });
    api.getCampaignAnalytics.mockResolvedValue({
      campaignId: campaign.id,
      range: { from: null, to: null },
      totalEvents: 0,
      counts: {},
      trends: [],
      sources: [],
      plannedTrafficSources: [],
      conversions: { count: 0, value: null, conversionRate: null, conversionRateFormula: "" },
      tracking: {
        dataSource: "internal_events",
        externalAffiliateTrackingConnected: false,
        hasEvents: false,
        conversionRevenueAvailable: false,
        notes: [],
      },
    });
  });

  it("states that external affiliate tracking is not connected and shows no fake numbers", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[`/app/campaigns/${campaign.id}`]}>
          <Routes>
            <Route path="/app/campaigns/:campaignId" element={<CampaignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId("campaign-detail")).toBeInTheDocument();
    expect(screen.getByTestId("campaign-status-PAUSED")).toBeInTheDocument();

    await user.click(screen.getByTestId("campaign-detail-tab-analytics"));
    const notice = await screen.findByTestId("tracking-not-connected");
    expect(notice).toHaveTextContent(/not connected/i);
    expect(await screen.findByTestId("analytics-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("analytics-counts")).not.toBeInTheDocument();
  });
});
