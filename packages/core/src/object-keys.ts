export type DocumentVersionObjectKeyInput = {
  tenantId: string;
  projectId: string;
  documentId: string;
  versionId: string;
};

export type ChangeObjectKeyInput = {
  tenantId: string;
  projectId: string;
  changeId: string;
};

export type IngestManifestObjectKeyInput = {
  tenantId: string;
  projectId: string;
  ingestId: string;
};

function safeSegment(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${label} cannot be empty`);
  }
  if (trimmed.includes("..")) {
    throw new Error(`${label} cannot contain '..'`);
  }
  const safe = trimmed.replace(/[^A-Za-z0-9._-]+/g, "-");
  if (!safe || safe === "." || safe === "..") {
    throw new Error(`${label} is not a safe object key segment`);
  }
  return safe;
}

export function buildDocumentVersionObjectKey(input: DocumentVersionObjectKeyInput): string {
  return [
    "tenants",
    safeSegment(input.tenantId, "tenantId"),
    "projects",
    safeSegment(input.projectId, "projectId"),
    "documents",
    safeSegment(input.documentId, "documentId"),
    "versions",
    `${safeSegment(input.versionId, "versionId")}.md`
  ].join("/");
}

export function buildChangeBaseObjectKey(input: ChangeObjectKeyInput): string {
  return buildChangeObjectKey(input, "base.md");
}

export function buildChangeNewObjectKey(input: ChangeObjectKeyInput): string {
  return buildChangeObjectKey(input, "new.md");
}

export function buildChangeDiffObjectKey(input: ChangeObjectKeyInput): string {
  return buildChangeObjectKey(input, "diff.txt");
}

export function buildIngestManifestObjectKey(input: IngestManifestObjectKeyInput): string {
  return [
    "tenants",
    safeSegment(input.tenantId, "tenantId"),
    "projects",
    safeSegment(input.projectId, "projectId"),
    "ingests",
    `${safeSegment(input.ingestId, "ingestId")}.json`
  ].join("/");
}

function buildChangeObjectKey(input: ChangeObjectKeyInput, fileName: string): string {
  return [
    "tenants",
    safeSegment(input.tenantId, "tenantId"),
    "projects",
    safeSegment(input.projectId, "projectId"),
    "changes",
    safeSegment(input.changeId, "changeId"),
    fileName
  ].join("/");
}
