export function createSimpleDiff(oldText: string, newText: string): string {
  const oldLines = oldText.split(/\r?\n/);
  const newLines = newText.split(/\r?\n/);
  const maxLength = Math.max(oldLines.length, newLines.length);
  const lines: string[] = [];

  for (let index = 0; index < maxLength; index += 1) {
    const oldLine = oldLines[index];
    const newLine = newLines[index];

    if (oldLine === newLine && oldLine !== undefined) {
      lines.push(`  ${oldLine}`);
      continue;
    }

    if (oldLine !== undefined) {
      lines.push(`- ${oldLine}`);
    }

    if (newLine !== undefined) {
      lines.push(`+ ${newLine}`);
    }
  }

  return lines.join("\n");
}
