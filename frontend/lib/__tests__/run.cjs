const { readdirSync } = require('node:fs');
const { join } = require('node:path');

require('../../../backend/node_modules/ts-node').register({
  compilerOptions: { module: 'CommonJS' },
});

for (const file of readdirSync(__dirname).filter(file => file.endsWith('.test.ts'))) {
  require(join(__dirname, file));
}
