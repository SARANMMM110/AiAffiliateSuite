import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/app/auth-context";

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center text-ink-soft">
        Loading session…
      </div>
    );
  }

  if (user) {
    return (
      <Navigate
        to={user.role === "ADMIN" ? "/admin" : "/app"}
        replace
      />
    );
  }

  return <Outlet />;
}
