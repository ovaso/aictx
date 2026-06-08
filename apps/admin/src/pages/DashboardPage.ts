import { ApiClient } from "../api/client";

const projectId = "short-link-system";

export function DashboardPage(): string {
  return `
    <section class="page">
      <h1>Dashboard</h1>
      <div id="dashboard-stats" class="summary-grid">
        <article><strong>...</strong><span>Documents</span></article>
        <article><strong>...</strong><span>Chunks</span></article>
        <article><strong>...</strong><span>Constraints</span></article>
      </div>
    </section>
  `;
}

export async function hydrateDashboardPage(): Promise<void> {
  const target = document.querySelector<HTMLDivElement>("#dashboard-stats");
  if (!target) {
    return;
  }

  try {
    const stats = await new ApiClient().getProjectStats(projectId);
    target.innerHTML = `
      <article><strong>${stats.documents}</strong><span>Documents</span></article>
      <article><strong>${stats.chunks}</strong><span>Chunks</span></article>
      <article><strong>${stats.change_requests}</strong><span>Changes</span></article>
      <article><strong>${stats.constraints}</strong><span>Constraints</span></article>
      <article><strong>${stats.specs}</strong><span>Specs</span></article>
      <article><strong>${stats.r2_enabled ? "on" : "off"}</strong><span>R2 Backed</span></article>
    `;
  } catch (error) {
    target.innerHTML = `<p class="error">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}
