import { z } from "zod";

export const ChangeStatusSchema = z.enum([
  "draft",
  "proposed",
  "approved",
  "rejected",
  "applied",
  "apply_failed",
  "indexed",
  "active"
]);

export const ChangeRequestSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  projectId: z.string().min(1),
  targetPath: z.string().min(1),
  changeType: z.enum(["create", "update", "delete"]),
  title: z.string().min(1),
  reason: z.string().min(1),
  status: ChangeStatusSchema,
  diffText: z.string(),
  authorType: z.enum(["agent", "user", "system"]),
  authorName: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export type ChangeStatus = z.infer<typeof ChangeStatusSchema>;
export type ChangeRequest = z.infer<typeof ChangeRequestSchema>;
