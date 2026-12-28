// Scores the real model against ai-sentences.json. Uses DeepSeek credit (a fraction of a cent).
// Needs a build first:  npm run build && npm run test:ai
require('dotenv').config();
const { DeepseekService } = require('../dist/ai/deepseek.service');
const { cleanResult } = require('../dist/ai/filters');
const { SYSTEM_PROMPT, userMessage } = require('../dist/ai/search-prompt');
const { today } = require('../dist/ai/ai-limits.service');
const cases = require('./ai-sentences.json');

const sorted = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).sort()));
const model = new DeepseekService();

(async () => {
  if (!model.isConfigured()) {
    console.log('Add DEEPSEEK_API_KEY to backend/.env first.');
    process.exit(1);
  }
  let passed = 0, input = 0, output = 0;
  for (const [sentence, expected] of cases) {
    try {
      const reply = await model.askModel(SYSTEM_PROMPT, userMessage(sentence, today()));
      input += reply.inputTokens;
      output += reply.outputTokens;
      const { filters } = cleanResult(reply.json);
      // "house" or "homes" may or may not be read as a property type; that's not counted against it.
      if (!expected.propertyType) delete filters.propertyType;
      const ok = sorted(filters) === sorted(expected);
      if (ok) passed += 1;
      console.log(ok ? 'PASS' : 'FAIL', sentence, ok ? '' : `\n     expected ${sorted(expected)}\n     got      ${sorted(filters)}`);
    } catch (err) {
      console.log('FAIL', sentence, '-', err instanceof Error ? err.message : err);
    }
  }
  console.log(`\n${passed}/${cases.length} correct. Tokens: ${input} in, ${output} out.`);
})();
