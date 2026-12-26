import { useLocation } from "react-router-dom";
import { getNavItemByPath, getZoneByPath } from "@/app/navigation/registry";
import { WorkspacePlaceholder } from "@/components/layout/WorkspacePlaceholder";
import NotFound from "@/pages/NotFound";

export default function FoundationWorkspacePage() {
  const { pathname } = useLocation();
  const item = getNavItemByPath(pathname);
  if (!item) return <NotFound />;
  const zone = getZoneByPath(pathname);
  return <WorkspacePlaceholder zone={zone} item={item} />;
}
