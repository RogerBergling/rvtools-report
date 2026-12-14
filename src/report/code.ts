/**
 * Display-only wrapping for code blocks in Word/PDF. The source text stored in
 * the workspace is never modified; this only inserts visual line breaks for
 * long lines that would otherwise overflow a page.
 */
export function wrapCodeLines(code: string, maxChars = 112): string[] {
  const rawLines = code.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const lines: string[] = [];
  for (const rawLine of rawLines) {
    if (rawLine.length <= maxChars) {
      lines.push(rawLine);
      continue;
    }
    const indent = rawLine.match(/^\s*/)?.[0] ?? '';
    let remaining = rawLine;
    while (remaining.length > maxChars) {
      let cut = remaining.lastIndexOf(' ', maxChars);
      if (cut < Math.floor(maxChars * 0.4)) cut = maxChars;
      lines.push(remaining.slice(0, cut).replace(/\s+$/, ''));
      const rest = remaining.slice(cut).replace(/^\s+/, '');
      remaining = `${indent}  ${rest}`;
    }
    lines.push(remaining);
  }
  return lines;
}
