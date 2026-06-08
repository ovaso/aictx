ALTER TABLE document_versions ADD COLUMN object_key TEXT;
ALTER TABLE document_versions ADD COLUMN size_bytes INTEGER;
ALTER TABLE document_versions ADD COLUMN source_kind TEXT;
ALTER TABLE document_versions ADD COLUMN source_path TEXT;

ALTER TABLE change_requests ADD COLUMN base_object_key TEXT;
ALTER TABLE change_requests ADD COLUMN new_object_key TEXT;
ALTER TABLE change_requests ADD COLUMN diff_object_key TEXT;
ALTER TABLE change_requests ADD COLUMN base_content_hash TEXT;
ALTER TABLE change_requests ADD COLUMN new_content_hash TEXT;
ALTER TABLE change_requests ADD COLUMN diff_content_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_document_versions_object_key ON document_versions(object_key);
CREATE INDEX IF NOT EXISTS idx_change_requests_new_object_key ON change_requests(new_object_key);
CREATE INDEX IF NOT EXISTS idx_document_versions_content_hash ON document_versions(content_hash);
