import { loadContextDirectory, type LoadedContextRepository } from "@aictx/markdown";

export type ValidationSummary = {
  repository: LoadedContextRepository;
  documents: number;
  chunks: number;
};

export async function validateRepository(rootDir: string): Promise<ValidationSummary> {
  const repository = await loadContextDirectory(rootDir);
  return {
    repository,
    documents: repository.documents.length,
    chunks: repository.documents.reduce((total, document) => total + document.chunks.length, 0)
  };
}
