import type { Permission } from "./permissions";

export type Subject = {
  type: "agent" | "user" | "system";
  name: string;
  tenantId?: string;
  permissions: Permission[];
};

export type ProjectRef = {
  tenantId: string;
  projectId: string;
};

export type ContextBundle = {
  id: string;
  project: ProjectRef;
  query: string;
  documentIds: string[];
  createdAt: string;
};

export type { Permission };
