import { Command } from "commander";
import { validateRepository } from "./validation.js";

export function syncCommand(): Command {
  return new Command("sync")
    .description("Sync context files to AICTX")
    .argument("<rootDir>", "context repository directory")
    .option("--endpoint <url>", "AICTX Worker endpoint", "http://localhost:8787")
    .option("--tenant <tenantId>", "tenant id", "local")
    .option("--secret <secret>", "x-aictx-secret value")
    .action(async (rootDir: string, options: { endpoint: string; tenant: string; secret?: string }) => {
      try {
        const summary = await validateRepository(rootDir);
        const endpoint = options.endpoint.replace(/\/$/, "");
        const response = await fetch(`${endpoint}/api/ingest/local`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(options.secret ? { "x-aictx-secret": options.secret } : {})
          },
          body: JSON.stringify({
            tenant_id: options.tenant,
            project: summary.repository.project,
            documents: summary.repository.documents
          })
        });

        const responseBody = await response.text();
        if (!response.ok) {
          throw new Error(`Sync failed with ${response.status}: ${responseBody}`);
        }

        console.log("AICTX sync completed.");
        console.log(responseBody);
      } catch (error) {
        console.error("AICTX sync failed.");
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
      }
    });
}
