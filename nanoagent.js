async function send(messages) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages,
      tools: [
        { name: 'read_file', input_schema: { type: 'object', properties: { path: { type: 'string' } } } },
        { name: 'write_file', input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } } } },
        { name: 'execute_command', input_schema: { type: 'object', properties: { command: { type: 'string' } } } },
        { name: 'list_files', input_schema: { type: 'object', properties: { path: { type: 'string' } } } },
      ],
    })
  });
  if (!response.ok) throw new Error(`${response.status} - ${await response.text()}`);
  return await response.json();
}

console.log('\x1b[96mnanoagent\x1b[0m');
const fs = require('fs');
const { execSync } = require('child_process');
let prompt; (prompt = () => process.stdout.write('\n\x1b[0m\x1b[35myou\x1b[0m❯ '))();
const history = [];
let processing = false;

process.stdin.on('data', async (data) => {
  if (processing) return;
  processing = true;
  history.push({ role: 'user', content: data.toString().trim() });
  process.stdout.write('\n\x1b[96mAI\x1b[0m❯ ');

  while (processing) {
    const res = await send(history, []);
    history.push({ role: 'assistant', content: res.content });
    console.log(res.content.map(r => r.text || ` \x1b[96m${r.name}\x1b[0m(${r.path||r.command||''})\n`).join(''));

    if (res.stop_reason === 'tool_use') {
      const results = [];

      for (const block of res.content) {
        if (block.type === 'tool_use') {
          throw new Error('asd');
          results.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: {
              read_file: ({ path }) => fs.readFileSync(path, 'utf8'),
              write_file: ({ path, content }) => fs.writeFileSync(path, content, 'utf8'),
              list_files: ({ path = '.' }) => fs.readdirSync(path).sort().join('\n'),
              execute_command: ({ command }) => execSync(command, { encoding: 'utf-8' }) || '✓',
            }[block.name](block.input),
          });
        }
      }

      history.push({ role: 'user', content: results });
      continue;
    }

    processing = false;
  }

  prompt();
});
