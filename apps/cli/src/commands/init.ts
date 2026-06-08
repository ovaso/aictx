import { Command } from "commander";

export function initCommand(): Command {
  return new Command("init").description("Initialize an AICTX context repository").action(() => {
    console.log("aictx init placeholder");
  });
}
