const { marked } = require('marked');
const cases = [
  '> ' + '```mermaid\n> A-->B\n> ' + '```\n',
  '> ' + '```\n> a=1\n> ' + '```\n',
  '> | a | b |\n> | --- | --- |\n> | 1 | 2 |\n'
];
for (const s of cases) {
  console.log('IN:', JSON.stringify(s));
  console.log(marked.parse(s));
  console.log('---');
}