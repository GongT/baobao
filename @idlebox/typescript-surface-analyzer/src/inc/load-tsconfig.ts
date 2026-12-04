import { type IExtendParsedCommandLine, loadTsConfigJsonFile } from '@idlebox/tsconfig-loader';
import { dirname } from 'node:path';
import type { API } from 'typescript/unstable/sync';

export function getOptions(file: string, api: API, checkOut = false): IExtendParsedCommandLine {
	const command = loadTsConfigJsonFile(file, api);

	if (checkOut && command.options.outDir === dirname(command.options.configFilePath)) {
		throw new Error('Invalid project: outDir is not set or same with source directory in tsconfig.json.');
	}

	return command;
}
