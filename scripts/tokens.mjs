import { readFileSync } from 'node:fs';
import { parse } from 'postcss';

const file = 'src/components/common/tokens.css';
const css = parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
const tokens = [];
css.walkDecls(/^--/, (decl) => {
  const rule = decl.parent;
  tokens.push({
    name: decl.prop,
    value: decl.value,
    selector: rule.selector,
    media: rule.parent.name === 'media' ? rule.parent.params : undefined,
    file,
    line: decl.source.start.line,
  });
});

// Check each responsive override as well as the base declaration. Horizon
// supplies the theme inputs at runtime.
function checkAliases(token, path = []) {
  if (path.includes(token.name)) {
    throw new Error([...path, token.name].join(' → '));
  }
  for (const [, name] of token.value.matchAll(/var\(\s*(--[\w-]+)/g)) {
    if (name.startsWith('--sap')) continue;
    const matches = tokens.filter((entry) => entry.name === name);
    if (!matches.length)
      throw new Error(`${file}:${token.line} unknown ${name}`);
    for (const match of matches) checkAliases(match, [...path, token.name]);
  }
}

if (process.argv[2] === '--check') {
  for (const token of tokens) checkAliases(token);
} else {
  const term = process.argv[2]?.toLowerCase() ?? '';
  const matches = tokens.filter(({ name }) =>
    name.toLowerCase().includes(term),
  );
  process.stdout.write(JSON.stringify(matches, null, 2) + '\n');
}
