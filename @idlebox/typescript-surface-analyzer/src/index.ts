import type { API, Program } from 'typescript/unstable/sync';
import type { IExtendParsedCommandLine } from '@idlebox/tsconfig-loader';
import type { IMyLogger } from '@idlebox/logger';
import { FileCollector } from './inc/FileCollector.js';
import { IgnoreFiles } from './inc/IgnoreFiles.js';
import { consoleLogger } from './inc/logger.js';
import type { ITypescriptFile } from './inc/TokenCollector.js';
import { ApiHost } from './inc/tsapi.helpers.js';
export { loadTsConfigJsonFile, type IExtendParsedCommandLine } from '@idlebox/tsconfig-loader';
export { loadFilter } from './inc/loadFilter.js';
export { ExportKind } from './inc/TokenCollector.js';
export type { IIdentifierResult, ITypescriptFile } from './inc/TokenCollector.js';
export { IgnoreFiles };

export class TypescriptProject {
	public readonly projectFiles: readonly string[];
	public readonly additionalIgnores: IgnoreFiles;
	private readonly apiHost: ApiHost;

	constructor(
		readonly api: API,
		private readonly command: IExtendParsedCommandLine,
		private readonly logger: IMyLogger = consoleLogger,
	) {
		this.apiHost = new ApiHost();
		this.projectFiles = this.command.fileNames;
		this.additionalIgnores = new IgnoreFiles(logger);
	}

	get compilerOptions() {
		return this.command.options;
	}

	get projectRoot() {
		return this.command.options.rootDir;
	}

	public execute(stripTags?: readonly string[]): ITypescriptFile[] {
		const configFilePath = this.command.options.configFilePath;
		const snapshot = this.api.updateSnapshot({ openProjects: [configFilePath] });
		try {
			const project = snapshot.getProject(configFilePath);
			if (!project) {
				throw new Error(`TypeScript API 未加载项目配置: ${configFilePath}`);
			}

			const program: Program = project.program;
			const ret = new FileCollector(this.apiHost, this.command.options, this.logger);
			if (stripTags) {
				ret.stripTags = stripTags;
			}

			const sources = [];
			for (const fileName of program.getSourceFileNames()) {
				if (this.additionalIgnores.isIgnored(fileName)) {
					continue;
				}

				const sourceFile = program.getSourceFile(fileName);
				if (!sourceFile) {
					throw new Error(`TypeScript API 未返回项目文件: ${fileName}`);
				}
				if (sourceFile.isDeclarationFile || program.isSourceFileDefaultLibrary(sourceFile) || program.isSourceFileFromExternalLibrary(sourceFile)) {
					continue;
				}

				sources.push(sourceFile);
			}

			return ret.collect(sources);
		} finally {
			snapshot.dispose();
		}
	}
}
