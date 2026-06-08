import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { chunkMarkdownDocument, type MarkdownChunk } from "./chunker.js";
import { parseMarkdownDocument, type ParsedMarkdownDocument } from "./frontmatter.js";

export const LoadedProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  default_visibility: z.enum(["public", "project", "private"]).default("project")
});

export const LoadedDocumentFrontmatterSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["constraint", "spec", "decision", "knowledge", "runbook", "preference"]),
  project: z.string().min(1),
  priority: z.coerce.number().int(),
  visibility: z.enum(["public", "project", "private"]),
  title: z.string().min(1).optional(),
  tags: z.array(z.string()).default([]),
  status: z.string().min(1).default("active")
});

export type LoadedProject = z.infer<typeof LoadedProjectSchema>;
export type LoadedDocumentFrontmatter = z.infer<typeof LoadedDocumentFrontmatterSchema>;

export type LoadedDocument = {
  path: string;
  absolute_path: string;
  frontmatter: LoadedDocumentFrontmatter;
  body: string;
  raw: string;
  chunks: MarkdownChunk[];
};

export type LoadedContextRepository = {
  root_dir: string;
  project: LoadedProject;
  documents: LoadedDocument[];
};

const documentDirectories = ["constraints", "specs", "decisions", "knowledge"] as const;

export class ContextLoadError extends Error {
  constructor(
    public readonly filePath: string,
    message: string
  ) {
    super(`${filePath}: ${message}`);
    this.name = "ContextLoadError";
  }
}

function describeError(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues.map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`).join("; ");
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function firstMarkdownTitle(body: string): string | null {
  return body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? null;
}

function normalizeDocument(
  relativePath: string,
  absolutePath: string,
  parsed: ParsedMarkdownDocument
): LoadedDocument {
  const frontmatter = LoadedDocumentFrontmatterSchema.parse(parsed.frontmatter);
  const title = frontmatter.title ?? firstMarkdownTitle(parsed.body) ?? frontmatter.id;
  const normalizedFrontmatter: LoadedDocumentFrontmatter = {
    ...frontmatter,
    title
  };

  return {
    path: relativePath,
    absolute_path: absolutePath,
    frontmatter: normalizedFrontmatter,
    body: parsed.body,
    raw: parsed.raw,
    chunks: chunkMarkdownDocument(parsed.body, frontmatter.id)
  };
}

async function readMarkdownFiles(rootDir: string, directory: string): Promise<string[]> {
  const absoluteDir = path.join(rootDir, directory);
  try {
    const entries = await readdir(absoluteDir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map((entry) => path.join(directory, entry.name))
      .sort();
  } catch (error: unknown) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

export async function loadProject(rootDir: string): Promise<LoadedProject> {
  const projectPath = path.join(rootDir, "project.yaml");
  try {
    const content = await readFile(projectPath, "utf8");
    return LoadedProjectSchema.parse(parseYaml(content));
  } catch (error) {
    throw new ContextLoadError(projectPath, describeError(error));
  }
}

export async function loadContextDirectory(rootDir: string): Promise<LoadedContextRepository> {
  const project = await loadProject(rootDir);
  const documentPaths = (
    await Promise.all(documentDirectories.map((directory) => readMarkdownFiles(rootDir, directory)))
  ).flat();

  const documents = await Promise.all(
    documentPaths.map(async (relativePath) => {
      const absolutePath = path.join(rootDir, relativePath);
      try {
        const content = await readFile(absolutePath, "utf8");
        return normalizeDocument(relativePath, absolutePath, parseMarkdownDocument(content));
      } catch (error) {
        throw new ContextLoadError(absolutePath, describeError(error));
      }
    })
  );

  return {
    root_dir: rootDir,
    project,
    documents
  };
}
