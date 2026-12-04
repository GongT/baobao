import { inspect, type InspectOptions } from 'node:util';
import type { Identifier, ModuleExportName, Node, SourceFile } from 'typescript/unstable/ast';
import { createColor, createInspectTab } from './logger.js';
import type { IResolveResult } from './MapResolver.js';
import { ApiHost } from './tsapi.helpers.js';

import type { IMyLogger } from '@idlebox/logger';
import { relative } from 'node:path';
import type { inspect as utilsInspect } from 'node:util';

export interface WithOriginal {
	id?: ModuleExportName;
}

export interface IResolveResultWithNode {
	node: Node;
	reference: IResolveResult;
}

export interface IDefaultResult {
	node: Node;
	id?: Identifier;
	kind: ExportKind;
}

export interface IIdentifierResult {
	node: Node;
	id: ModuleExportName;
	kind: ExportKind;
	reference?: IResolveResult & WithOriginal;
}

export enum ExportKind {
	Unknown = 0,
	Variable = 1,
	Function = 2,
	Class = 3,
	Type = 4,
}

export interface ITypescriptFile {
	readonly sourceFile: SourceFile;
	readonly relativePath: string;
	readonly absolutePath: string;

	readonly identifiers: Map<string, IIdentifierResult>;
	readonly references: IResolveResultWithNode[];
	readonly defaultExport?: IDefaultResult;
}

export class TokenCollector implements ITypescriptFile {
	public readonly identifiers = new Map<string, IIdentifierResult>();
	public readonly references: IResolveResultWithNode[] = [];
	private _defaultExport?: IDefaultResult;

	public readonly absolutePath: string;
	constructor(
		public readonly sourceFile: SourceFile,
		public readonly relativePath: string,
		private readonly logger: IMyLogger,
	) {
		this.absolutePath = sourceFile.fileName;
	}

	add(id: Identifier, node: Node, kind: ExportKind) {
		const name = ApiHost.idToString(id);
		if (this.identifiers.has(name)) this.logger.debug('duplicate exported identifier: %s', ApiHost.idToString(id));

		this.identifiers.set(name, { node, id, kind });
	}

	addRef(id: ModuleExportName, node: Node, reference: IResolveResult & WithOriginal, kind = ExportKind.Unknown) {
		const name = ApiHost.idToString(id);
		if (this.identifiers.has(name)) this.logger.debug('duplicate exported identifier: %s', ApiHost.idToString(id));

		this.identifiers.set(name, { node, id, kind, reference });
	}

	addNamespaceRef(otherFile: IResolveResult, node: Node) {
		this.references.push({
			reference: otherFile,
			node,
		});
	}

	setDefault(id: undefined | Identifier, node: Node, kind: ExportKind) {
		if (this._defaultExport) this.logger.error('duplicate exported identifier: default');
		this._defaultExport = { id, node, kind };
	}

	get relativeToCwd() {
		const r = relative(process.cwd(), this.absolutePath).replace(/\\/g, '/');
		return r.startsWith('.') ? r : `./${r}`;
	}

	createHumanReadableLocation(node: Node) {
		const pos = this.sourceFile.getLineAndCharacterOfPosition(node.getStart());
		return `${this.relativeToCwd}:${pos.line + 1}:${pos.character + 1}`;
	}

	get defaultExport() {
		return this._defaultExport;
	}

	[inspect.custom](depth: number, inspectOptions: InspectOptions, _inspect: typeof utilsInspect) {
		const tab = createInspectTab(depth, inspectOptions);
		const c = createColor(inspectOptions);

		let ret = `ITypescriptFile< ${c.blue(this.relativePath)} > {\n`;

		if (this.identifiers.size > 0) {
			ret += `${tab + c.blue('identifiers')}(${this.identifiers.size}):\n`;
			for (const [name, def] of this.identifiers.entries()) {
				ret += `${tab}  - ${c.green(name)}`;
				if (def.reference) {
					ret += ' (';
					if (def.kind !== ExportKind.Unknown) {
						ret += `${ExportKind[def.kind]} `;
					}
					ret += `from ${def.reference.type === 'file' ? def.reference.relative : def.reference.name}`;
					if (def.reference.id) {
						ret += `:${ApiHost.idToString(def.reference.id)}`;
					}
					ret += ')';
				} else {
					ret += ` (${ExportKind[def.kind]})`;
				}
				ret += '\n';
			}
		}

		if (this.references.length) {
			ret += `${tab + c.blue('references')}(${this.references.length}):\n`;
			for (const { reference } of this.references) {
				ret += `${tab}  - ${c.green(reference.type === 'file' ? reference.relative : reference.name)}\n`;
			}
		}

		if (this._defaultExport) {
			ret += `${tab + c.red('default')}: `;
			if (this._defaultExport.id) {
				ret += c.gay(ApiHost.idToString(this._defaultExport.id));
			} else {
				ret += c.gay('anonymouse');
			}
			ret += ` (${ExportKind[this._defaultExport.kind]})`;
		}
		return `${ret.trim()}\n}`;
	}
}
