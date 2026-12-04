import * as api from './index.js';
import { resolve } from 'node:path';
import { inspect } from 'node:util';
import { API } from 'typescript/unstable/sync';
import { getOptions } from './inc/load-tsconfig.js';

const typescript = new API({ cwd: process.cwd() });
try {
	const options = getOptions(resolve(import.meta.dirname, '../test'), typescript, true);
	const p = new api.TypescriptProject(typescript, options);
	p.additionalIgnores.add('**/*.ignore.ts');
	const list = p.execute();
	console.log(
		list
			.map((e) => {
				return inspect(e, { colors: true });
			})
			.join('\n'),
	);
} finally {
	typescript.close();
}
