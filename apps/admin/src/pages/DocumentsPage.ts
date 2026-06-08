import { ApiClient, type ProjectDocument } from "../api/client";

const projectId = "short-link-system";

function documentRow(document: ProjectDocument): string {
  const latest = document.latest_version;
  return `
    <tr>
      <td><button class="link-button" data-document-id="${document.document.id}">${document.document.title}</button></td>
      <td>${document.document.kind}</td>
      <td>${document.document.path}</td>
      <td>${latest?.object_key ?? ""}</td>
      <td>${latest?.content_hash?.slice(0, 12) ?? ""}</td>
    </tr>
  `;
}

export function DocumentsPage(): string {
  return `
    <section class="page">
      <h1>Documents</h1>
      <div id="documents-list">Loading...</div>
      <div id="document-content" class="detail-panel muted">Select a document to view content.</div>
    </section>
  `;
}

export async function hydrateDocumentsPage(): Promise<void> {
  const target = document.querySelector<HTMLDivElement>("#documents-list");
  if (!target) {
    return;
  }

  try {
    const response = await new ApiClient().getProjectDocuments(projectId);
    target.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Kind</th>
            <th>Path</th>
            <th>Object Key</th>
            <th>Hash</th>
          </tr>
        </thead>
        <tbody>${response.documents.map(documentRow).join("")}</tbody>
      </table>
    `;
    target.querySelectorAll<HTMLButtonElement>("[data-document-id]").forEach((button) => {
      button.addEventListener("click", () => {
        void showDocumentContent(button.dataset.documentId ?? "");
      });
    });
  } catch (error) {
    target.innerHTML = `<p class="error">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

async function showDocumentContent(documentId: string): Promise<void> {
  const target = document.querySelector<HTMLDivElement>("#document-content");
  if (!target) {
    return;
  }
  try {
    const response = await new ApiClient().getProjectDocumentContent(projectId, documentId);
    target.classList.remove("muted");
    target.innerHTML = `
      <h2>${response.document_id}</h2>
      <p><strong>Object key:</strong> ${response.object_key ?? "legacy"}</p>
      <pre class="diff-view">${escapeHtml(response.content)}</pre>
    `;
  } catch (error) {
    target.innerHTML = `<p class="error">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
