import { logger } from '@idlebox/logger';
import { shutdown } from '@idlebox/node';
import { functionToDisposable, registerGlobalLifecycle } from '@idlebox/common';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { IContext } from './config.js';
import { createTypescriptApi } from './tsconfig-loader.js';

export async function loadTypescript(context: IContext) {
	let tsconfigFile: string = resolve(process.cwd(), context.project);
	if (statSync(tsconfigFile).isDirectory()) {
		tsconfigFile = resolve(tsconfigFile, 'tsconfig.json');
		if (!existsSync(tsconfigFile)) {
			logger.error(`missing "tsconfig.json" in: long<${tsconfigFile}>`);
			shutdown(1);
		}
	} else if (!existsSync(tsconfigFile)) {
		logger.error(`missing tsconfig: long<${tsconfigFile}>`);
		shutdown(1);
	}

	const { api, configFiles } = createTypescriptApi(tsconfigFile, {
		exclude: context.excludePatterns,
		include: context.includePatterns,
	});
	registerGlobalLifecycle(functionToDisposable(() => api.close()));

	return {
		api,
		file: tsconfigFile,
		configFiles,
	} as const;
}
