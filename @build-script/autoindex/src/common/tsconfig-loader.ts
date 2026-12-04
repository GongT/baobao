import { loadTsConfigJsonFile, type IExtendParsedCommandLine } from '@idlebox/typescript-surface-analyzer';
import { parse, stringify } from 'comment-json';
import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { API } from 'typescript/unstable/sync';
import type { FileSystem } from 'typescript/unstable/fs';

interface ILoadTsConfigJsonOptions {
	exclude?: string[];
	include?: string[];
}

interface ITsConfigJson extends Record<string, unknown> {
	exclude?: string[];
	include?: string[];
}

export function createTypescriptApi(tsconfigJson: string, options: ILoadTsConfigJsonOptions = {}) {
	const configPath = resolve(tsconfigJson);
	const configFiles = new Set<string>();
	const hasOverrides = !!options.exclude?.length || !!options.include?.length;

	const fs: FileSystem = {
		readFile(file) {
			const path = resolve(file);
			const filename = basename(path);
			if (path !== configPath && !(filename.startsWith('tsconfig') && filename.endsWith('.json'))) {
				return undefined;
			}

			configFiles.add(path);
			if (!hasOverrides) {
				return undefined;
			}

			const config = parse(readFileSync(path, 'utf-8')) as ITsConfigJson;
			if (Array.isArray(config.exclude)) {
				config.exclude = config.exclude.filter((pattern) => !pattern.endsWith('.generated.ts'));
			}
			if (path === configPath) {
				if (options.exclude?.length) {
					config.exclude ??= [];
					config.exclude.push(...options.exclude);
				}
				if (options.include?.length) {
					config.include ??= [];
					config.include.push(...options.include);
				}
			}
			return stringify(config, null, 2);
		},
	};

	const api = new API({ cwd: dirname(configPath), fs });
	return { api, configFiles };
}

export function loadTsConfigJson(api: API, tsconfigJson: string, configFiles: ReadonlySet<string>) {
	const command: IExtendParsedCommandLine = loadTsConfigJsonFile(tsconfigJson, api);
	return { command, configFiles: [...configFiles] };
}
