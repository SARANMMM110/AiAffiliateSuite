import { Outlet } from "react-router-dom";

/** Content wrapper — chrome lives in AdminConsoleShell. */
export function AdminLayout() {
  return (
    <div className="grid gap-7" data-testid="admin-shell">
      <Outlet />
    </div>
  );
}
