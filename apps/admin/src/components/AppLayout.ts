export function AppLayout(content: string): string {
  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand">AICTX</div>
        <nav class="nav">
          <a href="#/dashboard">Dashboard</a>
          <a href="#/documents">Documents</a>
          <a href="#/changes">Changes</a>
          <a href="#/audit">Audit</a>
        </nav>
      </aside>
      <main class="main">${content}</main>
    </div>
  `;
}
