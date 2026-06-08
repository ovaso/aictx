export const Permissions = {
  readContext: "read_context",
  searchContext: "search_context",
  proposeChange: "propose_change",
  approveChange: "approve_change",
  adminProject: "admin_project",
  adminOrg: "admin_org"
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];
