ALTER TABLE change_requests ADD COLUMN base_document_id TEXT;
ALTER TABLE change_requests ADD COLUMN base_version_id TEXT;
ALTER TABLE change_requests ADD COLUMN base_content TEXT;
ALTER TABLE change_requests ADD COLUMN new_content TEXT;

ALTER TABLE approvals ADD COLUMN reviewer_type TEXT;
ALTER TABLE approvals ADD COLUMN reviewer_name TEXT;
ALTER TABLE approvals ADD COLUMN decision TEXT;
ALTER TABLE approvals ADD COLUMN comment TEXT;

ALTER TABLE document_versions ADD COLUMN version_number INTEGER;
ALTER TABLE document_versions ADD COLUMN source TEXT NOT NULL DEFAULT 'ingest';
ALTER TABLE document_versions ADD COLUMN change_request_id TEXT;

CREATE INDEX IF NOT EXISTS idx_change_requests_status ON change_requests(status);
CREATE INDEX IF NOT EXISTS idx_change_requests_tenant_project_status ON change_requests(tenant_id, project_id, status);
CREATE INDEX IF NOT EXISTS idx_approvals_change_request_id ON approvals(change_request_id);
CREATE INDEX IF NOT EXISTS idx_document_versions_document_id ON document_versions(document_id);
CREATE INDEX IF NOT EXISTS idx_document_versions_change_request_id ON document_versions(change_request_id);
