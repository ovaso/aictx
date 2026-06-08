import { readFile } from "node:fs/promises";
import path from "node:path";
import { LoadedDocumentFrontmatterSchema, parseMarkdownDocument } from "@aictx/markdown";
import { Command } from "commander";

function inferTargetPath(filePath: string): string {
  const normalized = filePath.split(path.sep).join("/");
  const match = normalized.match(/(constraints|specs|decisions|knowledge)\/.+\.md$/);
  return match?.[0] ?? path.basename(filePath);
}

function firstTitle(body: string): string | null {
  return body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? null;
}

export function proposeCommand(): Command {
  return new Command("propose")
    .description("Propose a context change")
    .argument("<file>", "Markdown file to propose")
    .requiredOption("--project <projectId>", "project id")
    .requiredOption("--reason <reason>", "change reason")
    .option("--endpoint <url>", "AICTX Worker endpoint", "http://localhost:8787")
    .option("--tenant <tenantId>", "tenant id", "local")
    .option("--author <name>", "author name", "codex")
    .option("--title <title>", "change title")
    .option("--secret <secret>", "x-aictx-secret value")
    .action(
      async (
        file: string,
        options: {
          endpoint: string;
          tenant: string;
          project: string;
          reason: string;
          author: string;
          title?: string;
          secret?: string;
        }
      ) => {
        try {
          const content = await readFile(file, "utf8");
          const parsed = parseMarkdownDocument(content);
          const frontmatter = LoadedDocumentFrontmatterSchema.parse(parsed.frontmatter);
          const endpoint = options.endpoint.replace(/\/$/, "");
          const documentResponse = await fetch(
            `${endpoint}/api/projects/${options.project}/documents/${encodeURIComponent(frontmatter.id)}`,
            {
              headers: options.secret ? { "x-aictx-secret": options.secret } : {}
            }
          );
          const existing = documentResponse.ok
            ? ((await documentResponse.json()) as {
                document: { id: string; path: string };
                latest_version: { id: string } | null;
              })
            : null;
          const changeType = existing ? "update_document" : "create_document";
          const targetPath = existing?.document.path ?? inferTargetPath(file);
          const response = await fetch(`${endpoint}/api/changes/propose`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...(options.secret ? { "x-aictx-secret": options.secret } : {})
            },
            body: JSON.stringify({
              tenant_id: options.tenant,
              project_id: options.project,
              target_path: targetPath,
              change_type: changeType,
              title: options.title ?? `${changeType === "update_document" ? "Update" : "Create"} ${firstTitle(parsed.body) ?? frontmatter.id}`,
              reason: options.reason,
              author_type: "agent",
              author_name: options.author,
              base_document_id: existing?.document.id,
              base_version_id: existing?.latest_version?.id,
              new_content: content
            })
          });

          const body = await response.text();
          if (!response.ok) {
            throw new Error(`Propose failed with ${response.status}: ${body}`);
          }

          console.log("AICTX propose completed.");
          console.log(body);
        } catch (error) {
          console.error("AICTX propose failed.");
          console.error(error instanceof Error ? error.message : String(error));
          process.exitCode = 1;
        }
      }
    );
}
