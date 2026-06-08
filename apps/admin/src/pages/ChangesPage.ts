import { ApiClient, type ChangeDetail, type ChangeSummary } from "../api/client";
import { DiffView } from "../components/DiffView";

const tenantId = "local";
const projectId = "short-link-system";
const api = new ApiClient();

function changeRow(change: ChangeSummary): string {
  return `
    <tr>
      <td><button class="link-button" data-change-id="${change.id}">${change.title}</button></td>
      <td>${change.change_type}</td>
      <td>${change.status}</td>
      <td>${change.author_name}</td>
      <td>${change.created_at}</td>
    </tr>
  `;
}

function detailHtml(change: ChangeDetail): string {
  return `
    <section class="detail-panel">
      <h2>${change.title}</h2>
      <p><strong>Reason:</strong> ${change.reason}</p>
      <p><strong>Author:</strong> ${change.author_type}/${change.author_name}</p>
      <p><strong>Target:</strong> ${change.target_path}</p>
      <p><strong>New object:</strong> ${change.new_object_key ?? ""}</p>
      <p><strong>Diff object:</strong> ${change.diff_object_key ?? ""}</p>
      ${DiffView(change.diff_text)}
      <label class="field-label">
        Comment
        <textarea id="review-comment" rows="3" placeholder="Optional review comment"></textarea>
      </label>
      <div class="button-row">
        <button id="approve-change" data-change-id="${change.id}">Approve</button>
        <button id="reject-change" data-change-id="${change.id}" class="danger">Reject</button>
      </div>
    </section>
  `;
}

export function ChangesPage(): string {
  return `
    <section class="page">
      <h1>Changes</h1>
      <div class="changes-layout">
        <div id="changes-list">Loading...</div>
        <div id="change-detail" class="muted">Select a change to review.</div>
      </div>
    </section>
  `;
}

export async function hydrateChangesPage(): Promise<void> {
  await refreshChanges();
}

async function refreshChanges(): Promise<void> {
  const target = document.querySelector<HTMLDivElement>("#changes-list");
  const detail = document.querySelector<HTMLDivElement>("#change-detail");
  if (!target || !detail) {
    return;
  }

  try {
    const response = await api.getPendingChanges(tenantId, projectId);
    target.innerHTML =
      response.changes.length === 0
        ? `<p class="muted">No pending changes.</p>`
        : `
          <table class="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Status</th>
                <th>Author</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>${response.changes.map(changeRow).join("")}</tbody>
          </table>
        `;

    target.querySelectorAll<HTMLButtonElement>("[data-change-id]").forEach((button) => {
      button.addEventListener("click", () => {
        void showChange(button.dataset.changeId ?? "");
      });
    });
  } catch (error) {
    target.innerHTML = `<p class="error">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

async function showChange(id: string): Promise<void> {
  const detail = document.querySelector<HTMLDivElement>("#change-detail");
  if (!detail) {
    return;
  }

  try {
    const change = await api.getChange(id);
    detail.innerHTML = detailHtml(change);
    document.querySelector<HTMLButtonElement>("#approve-change")?.addEventListener("click", () => {
      void reviewChange(id, "approve");
    });
    document.querySelector<HTMLButtonElement>("#reject-change")?.addEventListener("click", () => {
      void reviewChange(id, "reject");
    });
  } catch (error) {
    detail.innerHTML = `<p class="error">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

async function reviewChange(id: string, decision: "approve" | "reject"): Promise<void> {
  const comment = document.querySelector<HTMLTextAreaElement>("#review-comment")?.value ?? "";
  if (decision === "approve") {
    await api.approveChange(id, comment);
  } else {
    await api.rejectChange(id, comment);
  }
  const detail = document.querySelector<HTMLDivElement>("#change-detail");
  if (detail) {
    detail.innerHTML = `<p class="muted">Review submitted.</p>`;
  }
  await refreshChanges();
}
