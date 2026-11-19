import { Navigate, Route, Routes } from "react-router-dom";
import { AuthLayout } from "@/layouts/auth-layout";
import { AppShell } from "@/layouts/app-shell";
import { LoginPage } from "@/pages/login-page";
import { RegisterPage } from "@/pages/register-page";
import { ForgotPasswordPage } from "@/pages/forgot-password-page";
import { ResetPasswordPage } from "@/pages/reset-password-page";
import { SalesPage } from "@/pages/sales-page";
import { DashboardPage } from "@/pages/dashboard-page";
import { CreditsPage } from "@/pages/credits-page";
import { BuyCreditsPage } from "@/pages/buy-credits-page";
import { AccountPage } from "@/pages/account-page";
import { AgencyTeamPage } from "@/pages/agency-team-page";
import { PagesLibraryPage } from "@/pages/pages-library-page";
import { PageBuilderPage } from "@/pages/page-builder-page";
import { WritePage } from "@/pages/write-page";
import { PublicPageView } from "@/pages/public-page-view";
import { EmailStudioPage } from "@/pages/email-studio-page";
import { VoiceStudioPage } from "@/pages/voice-studio-page";
import { VideoLibraryPage } from "@/pages/videos-library-page";
import { MakeNewVideoPage } from "@/pages/make-new-video-page";
import { VideoEditorPage } from "@/pages/video-editor-page";
import { BonusStudioPage } from "@/pages/bonus-studio-page";
import { BonusEditorPage } from "@/pages/bonus-editor-page";
import { BonusBundlePage } from "@/pages/bonus-bundle-page";
import { ThumbnailStudioPage } from "@/pages/thumbnail-studio-page";
import { ThumbnailEditorPage } from "@/pages/thumbnail-editor-page";
import { KnowledgePage } from "@/pages/knowledge-page";
import { AdminLayout } from "@/pages/admin/admin-layout";
import { AdminOverviewPage } from "@/pages/admin/admin-overview-page";
import { AdminUsersPage } from "@/pages/admin/admin-users-page";
import { AdminUserDetailPage } from "@/pages/admin/admin-user-detail-page";
import { AdminJobsPage } from "@/pages/admin/admin-jobs-page";
import { AdminInvitesPage } from "@/pages/admin/admin-invites-page";
import { AdminPlansPage } from "@/pages/admin/admin-plans-page";
import { AdminCreditEnquiriesPage } from "@/pages/admin/admin-credit-enquiries-page";
import { AdminSettingsPage } from "@/pages/admin/admin-settings-page";
import { AdminLoginPage } from "@/pages/admin/admin-login-page";
import { AdminConsoleShell } from "@/pages/admin/admin-console-shell";
import { ProtectedRoute } from "./protected-route";
import { PublicOnlyRoute } from "./public-only-route";
import { AdminRoute } from "./admin-route";

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<SalesPage />} />
      <Route path="/p/:publicId" element={<PublicPageView />} />

      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
      </Route>

      {/* Dedicated admin console — /admin → login when not ADMIN */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route element={<AdminRoute />}>
        <Route path="/admin" element={<AdminConsoleShell />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="users/:userId" element={<AdminUserDetailPage />} />
            <Route path="plans" element={<AdminPlansPage />} />
            <Route path="credit-enquiries" element={<AdminCreditEnquiriesPage />} />
            <Route path="invites" element={<AdminInvitesPage />} />
            <Route path="jobs" element={<AdminJobsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/app" element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="pages" element={<PagesLibraryPage />} />
          <Route path="pages/:pageId" element={<PageBuilderPage />} />
          <Route path="voice" element={<VoiceStudioPage />} />
          <Route path="videos" element={<VideoLibraryPage />} />
          <Route path="videos/new" element={<MakeNewVideoPage />} />
          <Route path="videos/:videoId" element={<VideoEditorPage />} />
          <Route path="bonuses" element={<BonusStudioPage />} />
          <Route path="bonuses/bundles/:bundleId" element={<BonusBundlePage />} />
          <Route path="bonuses/:bonusId" element={<BonusEditorPage />} />
          <Route path="thumbnails" element={<ThumbnailStudioPage />} />
          <Route path="thumbnails/:thumbnailId" element={<ThumbnailEditorPage />} />
          <Route path="email" element={<EmailStudioPage />} />
          <Route path="write" element={<WritePage />} />
          <Route path="knowledge" element={<KnowledgePage />} />
          <Route
            path="campaigns/*"
            element={<Navigate to="/app/knowledge" replace />}
          />
          <Route path="agency" element={<AgencyTeamPage />} />
          <Route path="team" element={<Navigate to="/app/agency" replace />} />
          <Route path="whitelabel" element={<Navigate to="/app" replace />} />
          <Route path="domains" element={<Navigate to="/app" replace />} />
          <Route path="credits" element={<CreditsPage />} />
          <Route path="credits/buy" element={<BuyCreditsPage />} />
          <Route path="account" element={<AccountPage />} />
          {/* Legacy path → new admin console */}
          <Route path="admin/*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
