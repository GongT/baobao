import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { API, CompilerOptions } from 'typescript/unstable/sync';
import type { ConfigResponse } from 'typescript/unstable/proto';

export interface IFilledOptions extends CompilerOptions {
	configFilePath: string;
	outDir: string;
	rootDir: string;
	declarationDir: string;
}

export type IExtendParsedCommandLine = Omit<ConfigResponse, 'options'> & {
	options: IFilledOptions;
};

/**
 * 从 tsconfig.json 加载编译选项
 */
export function loadTsConfigJsonFile(project: string, api: API): IExtendParsedCommandLine {
	let path = resolve(process.cwd(), project);

	const sub = resolve(path, 'tsconfig.json');
	if (existsSync(sub)) {
		path = sub;
	}

	const command = api.parseConfigFile(path);
	const options = command.options as CompilerOptions & { configFilePath?: string };

	return {
		...command,
		options: fillOptions(options),
	};
}

/**
 * 补齐 tsconfig 中未显式设置的目录选项
 */
export function fillOptions(options: CompilerOptions & { configFilePath?: string }): IFilledOptions {
	const configFilePath = options.configFilePath;
	if (!configFilePath) {
		throw new Error('TypeScript API 返回的编译选项缺少 configFilePath');
	}

	return Object.assign(options, {
		configFilePath,
		rootDir: options.rootDir ?? dirname(configFilePath),
		outDir: options.outDir ?? dirname(configFilePath),
		declarationDir: options.declarationDir ?? dirname(configFilePath),
	});
}

export function getSourceRoot(command: IExtendParsedCommandLine | CompilerOptions) {
	return getRoot(command, 'rootDir');
}

export function getOutputRoot(command: IExtendParsedCommandLine | CompilerOptions) {
	return getRoot(command, 'outDir');
}

export function getProjectConfigFile(command: IExtendParsedCommandLine | CompilerOptions): string {
	const options = 'options' in command ? command.options : command;
	const configFilePath = 'configFilePath' in options ? options.configFilePath : undefined;
	if (typeof configFilePath !== 'string') {
		throw new TypeError('can not get tsconfig.json path from TypeScript API');
	}
	return configFilePath;
}

function getRoot(command: IExtendParsedCommandLine | CompilerOptions, type: 'outDir' | 'rootDir') {
	const options = 'options' in command ? command.options : command;
	let root = options[type];
	const configFilePath = 'configFilePath' in options ? options.configFilePath : undefined;
	if (!root && typeof configFilePath === 'string') {
		root = dirname(configFilePath);
	}
	if (!root) {
		throw new TypeError('can not get tsconfig.json path from TypeScript API');
	}
	return root;
}
