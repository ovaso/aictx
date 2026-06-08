import { z } from "zod";

export const ContextBundleSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  projectId: z.string().min(1),
  query: z.string().min(1),
  documentIds: z.array(z.string().min(1)),
  createdAt: z.string().datetime()
});

export type ContextBundle = z.infer<typeof ContextBundleSchema>;
