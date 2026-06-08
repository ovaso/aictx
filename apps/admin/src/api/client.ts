export type ApiClientOptions = {
  baseUrl?: string;
};

export type ProjectStats = {
  project_id: string;
  documents: number;
  chunks: number;
  change_requests: number;
  constraints: number;
  specs: number;
  decisions: number;
  knowledge: number;
  r2_enabled?: boolean;
};

export type ProjectDocument = {
  document: {
    id: string;
    kind: string;
    path: string;
    title: string;
    status: string;
    visibility: string;
    priority: number;
  };
  latest_version: {
    id: string;
    object_key: string | null;
    content_hash: string;
    size_bytes: number | null;
    created_at: string;
  } | null;
};

export type ChangeSummary = {
  id: string;
  project_id: string;
  target_path: string;
  change_type: string;
  title: string;
  reason: string;
  status: string;
  author_type: string;
  author_name: string;
  created_at: string;
};

export type ChangeDetail = ChangeSummary & {
  tenant_id: string;
  diff_text: string;
  base_object_key: string | null;
  new_object_key: string | null;
  diff_object_key: string | null;
  base_content: string | null;
  new_content: string | null;
  updated_at: string;
};

export class ApiClient {
  constructor(private readonly options: ApiClientOptions = { baseUrl: "http://localhost:8787" }) {}

  private baseUrl(): string {
    return this.options.baseUrl ?? "http://localhost:8787";
  }

  private headers(): HeadersInit {
    const secret = window.localStorage.getItem("aictx.secret");
    return secret ? { "x-aictx-secret": secret } : {};
  }

  async getVersion(): Promise<{ name: string; version: string }> {
    const response = await fetch(`${this.baseUrl()}/api/version`);
    if (!response.ok) {
      throw new Error(`Version request failed: ${response.status}`);
    }
    return response.json();
  }

  async getProjectStats(projectId: string): Promise<ProjectStats> {
    const response = await fetch(`${this.baseUrl()}/api/projects/${projectId}/stats`, { headers: this.headers() });
    if (!response.ok) {
      throw new Error(`Stats request failed: ${response.status}`);
    }
    return response.json();
  }

  async getProjectDocuments(projectId: string): Promise<{ documents: ProjectDocument[] }> {
    const response = await fetch(`${this.baseUrl()}/api/projects/${projectId}/documents`, { headers: this.headers() });
    if (!response.ok) {
      throw new Error(`Documents request failed: ${response.status}`);
    }
    return response.json();
  }

  async getProjectDocumentContent(
    projectId: string,
    documentId: string
  ): Promise<{ document_id: string; version_id: string; object_key: string | null; content_hash: string | null; content: string }> {
    const response = await fetch(`${this.baseUrl()}/api/projects/${projectId}/documents/${documentId}/content`, {
      headers: this.headers()
    });
    if (!response.ok) {
      throw new Error(`Document content request failed: ${response.status}`);
    }
    return response.json();
  }

  async getPendingChanges(tenantId: string, projectId: string): Promise<{ changes: ChangeSummary[] }> {
    const params = new URLSearchParams({ tenant_id: tenantId, project_id: projectId });
    const response = await fetch(`${this.baseUrl()}/api/changes/pending?${params.toString()}`, { headers: this.headers() });
    if (!response.ok) {
      throw new Error(`Pending changes request failed: ${response.status}`);
    }
    return response.json();
  }

  async getChange(id: string): Promise<ChangeDetail> {
    const response = await fetch(`${this.baseUrl()}/api/changes/${id}`, { headers: this.headers() });
    if (!response.ok) {
      throw new Error(`Change detail request failed: ${response.status}`);
    }
    return response.json();
  }

  async approveChange(id: string, comment: string): Promise<unknown> {
    const response = await fetch(`${this.baseUrl()}/api/changes/${id}/approve`, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.headers() },
      body: JSON.stringify({ reviewer_type: "user", reviewer_name: "local-admin", comment })
    });
    if (!response.ok) {
      throw new Error(`Approve request failed: ${response.status}`);
    }
    return response.json();
  }

  async rejectChange(id: string, comment: string): Promise<unknown> {
    const response = await fetch(`${this.baseUrl()}/api/changes/${id}/reject`, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.headers() },
      body: JSON.stringify({ reviewer_type: "user", reviewer_name: "local-admin", comment })
    });
    if (!response.ok) {
      throw new Error(`Reject request failed: ${response.status}`);
    }
    return response.json();
  }
}
