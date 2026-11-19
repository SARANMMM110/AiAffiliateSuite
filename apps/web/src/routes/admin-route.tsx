import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/app/auth-context";

/**
 * Protects /admin/* pages. Unauthenticated or non-ADMIN users go to /admin/login.
 */
export function AdminRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="grid min-h-screen place-items-center bg-[#070b14] text-white/50"
        role="status"
      >
        Checking admin access…
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
    );
  }

  return <Outlet />;
}
