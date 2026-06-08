import { z } from "zod";

export const ProjectVisibilitySchema = z.enum(["public", "project", "private"]);

export const ProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  defaultVisibility: ProjectVisibilitySchema.default("project")
});

export const ProjectFileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  default_visibility: ProjectVisibilitySchema.default("project")
});

export type Project = z.infer<typeof ProjectSchema>;
export type ProjectFile = z.infer<typeof ProjectFileSchema>;
