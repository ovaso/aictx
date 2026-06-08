import { Command } from "commander";
import { validateRepository } from "./validation.js";

export function validateCommand(): Command {
  return new Command("validate")
    .description("Validate context files")
    .argument("<rootDir>", "context repository directory")
    .action(async (rootDir: string) => {
      try {
        const summary = await validateRepository(rootDir);
        console.log("AICTX validate passed.");
        console.log(`Project: ${summary.repository.project.id}`);
        console.log(`Documents: ${summary.documents}`);
        console.log(`Chunks estimated: ${summary.chunks}`);
      } catch (error) {
        console.error("AICTX validate failed.");
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
      }
    });
}
