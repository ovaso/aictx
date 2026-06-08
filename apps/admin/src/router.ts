import { AuditPage } from "./pages/AuditPage";
import { ChangesPage, hydrateChangesPage } from "./pages/ChangesPage";
import { DashboardPage, hydrateDashboardPage } from "./pages/DashboardPage";
import { DocumentsPage, hydrateDocumentsPage } from "./pages/DocumentsPage";

export function renderRoute(hash = window.location.hash): string {
  switch (hash) {
    case "#/documents":
      return DocumentsPage();
    case "#/changes":
      return ChangesPage();
    case "#/audit":
      return AuditPage();
    case "":
    case "#/":
    case "#/dashboard":
      return DashboardPage();
    default:
      return DashboardPage();
  }
}

export async function hydrateRoute(hash = window.location.hash): Promise<void> {
  if (hash === "#/documents") {
    await hydrateDocumentsPage();
    return;
  }

  if (hash === "#/changes") {
    await hydrateChangesPage();
    return;
  }

  if (hash === "" || hash === "#/" || hash === "#/dashboard") {
    await hydrateDashboardPage();
  }
}
