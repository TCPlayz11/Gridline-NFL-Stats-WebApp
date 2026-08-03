import { Outlet } from "react-router-dom";
import BottomDock from "./BottomDock";

export default function AppShell() {
  return (
    <div className="phone-shell" data-testid="app-shell">
      <Outlet />
      <BottomDock />
    </div>
  );
}
