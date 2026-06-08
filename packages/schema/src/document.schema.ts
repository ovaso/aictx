import { z } from "zod";

export const DocumentKindSchema = z.enum([
  "constraint",
  "spec",
  "decision",
  "knowledge",
  "runbook",
  "preference"
]);

export const DocumentVisibilitySchema = z.enum(["public", "project", "private"]);

export const ContextDocumentSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  projectId: z.string().min(1),
  kind: DocumentKindSchema,
  path: z.string().min(1),
  title: z.string().min(1),
  status: z.string().min(1).default("active"),
  visibility: DocumentVisibilitySchema,
  priority: z.number().int().default(0),
  tags: z.array(z.string()).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const ContextDocumentFrontmatterSchema = z.object({
  id: z.string().min(1),
  kind: DocumentKindSchema,
  project: z.string().min(1),
  priority: z.number().int(),
  visibility: DocumentVisibilitySchema,
  title: z.string().min(1).optional(),
  tags: z.array(z.string()).default([]),
  status: z.string().min(1).default("active")
});

export type DocumentKind = z.infer<typeof DocumentKindSchema>;
export type DocumentVisibility = z.infer<typeof DocumentVisibilitySchema>;
export type ContextDocument = z.infer<typeof ContextDocumentSchema>;
export type ContextDocumentFrontmatter = z.infer<typeof ContextDocumentFrontmatterSchema>;
