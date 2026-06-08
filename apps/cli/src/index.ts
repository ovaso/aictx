#!/usr/bin/env node
import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { proposeCommand } from "./commands/propose.js";
import { syncCommand } from "./commands/sync.js";
import { validateCommand } from "./commands/validate.js";

const program = new Command();

program.name("aictx").description("AICTX context control plane CLI").version("0.0.1");

program.addCommand(initCommand());
program.addCommand(validateCommand());
program.addCommand(syncCommand());
program.addCommand(proposeCommand());

program.parse();
