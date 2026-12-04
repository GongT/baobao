import type { IMyLogger } from '@idlebox/logger';
import { getSourceRoot } from '@idlebox/tsconfig-loader';
import { relative } from 'node:path';
import type { Identifier, Node, SourceFile } from 'typescript/unstable/ast';
import { SyntaxKind } from 'typescript/unstable/ast';
import {
	isClassDeclaration,
	isEnumDeclaration,
	isExportAssignment,
	isExportDeclaration,
	isFunctionDeclaration,
	isIdentifier,
	isInterfaceDeclaration,
	isModuleDeclaration,
	isNamespaceExport,
	isStringLiteral,
	isTypeAliasDeclaration,
	isVariableStatement,
} from 'typescript/unstable/ast/is';
import { showFile } from './logger.js';
import { MapResolver, type IResolveResult } from './MapResolver.js';
import { ExportKind, TokenCollector, type ITypescriptFile } from './TokenCollector.js';
import type { ApiHost } from './tsapi.helpers.js';

export class FileCollector {
	private readonly sourceRoot: string;
	private readonly sources = new Map<SourceFile, TokenCollector>();
	private readonly resolver: MapResolver;
	public stripTags: readonly string[] = ['internal'];

	constructor(
		private readonly api: ApiHost,
		options: import('typescript/unstable/sync').CompilerOptions,
		private readonly logger: IMyLogger,
	) {
		this.sourceRoot = getSourceRoot(options);
		this.resolver = new MapResolver(this.sourceRoot, options.paths);
	}

	collect(sourceFiles: SourceFile[]): ITypescriptFile[] {
		this.sources.clear();

		for (const sourceFile of sourceFiles) {
			const collector = new TokenCollector(sourceFile, this.relativeToRoot(sourceFile.fileName), this.logger);
			this.sources.set(sourceFile, collector);
		}

		for (const sourceFile of sourceFiles) {
			const collector = this.sources.get(sourceFile);
			if (!collector) throw new Error('internal error: collector not found');

			this.logger.debug`-> ${collector.relativePath} <-`;

			sourceFile.forEachChild((node: Node) => {
				this.tokenWalk(collector, node, this.logger);
			});
		}

		return [...this.sources.values()];
	}

	private relativeToRoot(abs: string) {
		return relative(this.sourceRoot, abs).replace(/^\/+|^[a-z]:[/\\]+/gi, '');
	}

	private tokenWalk(collect: TokenCollector, node: Node, logger: IMyLogger): void {
		if (node.kind === SyntaxKind.EndOfFile) {
			return;
		}

		const tagMatched = this.api.isTagMatch(node, this.stripTags);
		if (tagMatched) {
			logger.verbose` * skip node by tsdoc @${tagMatched}: ${SyntaxKind[node.kind]}`;
			return;
		}

		if (isExportDeclaration(node)) {
			logger.verbose` * found ExportDeclaration ${node.moduleSpecifier?.getText()}`;
			let reference: IResolveResult;
			try {
				if (node.moduleSpecifier) {
					// export {a, b, c} from 'xxxx';
					// biome-ignore lint/complexity/noCommaOperator: use global eval
					// biome-ignore lint/security/noGlobalEval: 必定是字符串字面值，除非目标代码写错了，暂不考虑这种情况
					const path: string = (0, eval)(node.moduleSpecifier.getText());
					reference = this.resolver.resolve(collect.absolutePath, path);

					logger.verbose`     resolved as ${reference}`;
				} else {
					// export {a, b, c};
					reference = this.resolver.convert(collect.absolutePath);
					logger.verbose`     convert to ${reference}`;
				}
			} catch (e: any) {
				this.logger.error`===================\n${e}\nLINE: long<${node.getText()}>\n long<${showFile(node)}>\n===================`;
				return;
			}

			if (node.exportClause) {
				const nodeDefaultType = node.isTypeOnly ? ExportKind.Type : ExportKind.Unknown;
				if (isNamespaceExport(node.exportClause)) {
					// export * as a from 'X';
					const nameAs = node.exportClause.name;
					logger.verbose`     is NamespaceExport: ${nameAs.getText()}`;
					collect.addRef(node.exportClause.name, node, { ...reference, id: nameAs }, nodeDefaultType);
				} else {
					// NamedExports
					if (node.moduleSpecifier) {
						// export {a as b, c} from 'X';
						// 重新导出可以直接用“as”前面的名字
						for (const item of node.exportClause.elements) {
							collect.addRef(item.name, node, { ...reference, id: item.propertyName }, item.isTypeOnly ? ExportKind.Type : nodeDefaultType);
						}
					} else {
						// export { a as b, c };
						/**
						 * TODO: 未实现，当前这种export必须使用 a as b 的形式，否则reference.id为空，在autoindex的表现就是它被忽略
						 * 这种情况只能在当前文件里找了，需要实现当前文件上下文
						 * 同时类型导出 export type {} / export {type A} 支持前向引用（实际可以认为都支持）
						 */
						for (const item of node.exportClause.elements) {
							collect.addRef(item.name, node, { ...reference, id: item.propertyName }, item.isTypeOnly ? ExportKind.Type : nodeDefaultType);
							if (!item.propertyName) {
								const loc = collect.createHumanReadableLocation(item.name);
								this.logger.warn`Attention: \`export { ${item.name.getText()} };\` can not resolve correctly now (file: ${loc})`;
							}
						}
					}
				}
			} else {
				// export * from X;

				try {
					collect.addNamespaceRef(reference, node);
				} catch (e: any) {
					this.logger.error(e.message, showFile(node));
				}
			}

			return;
		}

		if (isExportAssignment(node)) {
			// export default VALUE
			logger.debug(' * found ExportAssignment');
			const id: Identifier | undefined = isIdentifier(node.expression) ? node.expression : undefined;

			collect.setDefault(id, node, ExportKind.Variable);

			return;
		}

		if (!this.api.isExported(node)) {
			// logger.debug(' * not exported: %s', SyntaxKind[node.kind]);
			return;
		}

		if (isModuleDeclaration(node)) {
			logger.debug(' * found ModuleDeclaration');
			// export namespace|module
			if (isStringLiteral(node.name)) {
				this.logger.error('only .d.ts can use <export namespace|module "name">, and analyzer do not support this.', showFile(node));
			} else {
				collect.add(node.name, node, ExportKind.Variable);
			}

			return;
		}

		const _isEnumDeclaration = isEnumDeclaration(node); // export enum XXX { ... }
		const _isClassDeclaration = isClassDeclaration(node); // export class XXX {}
		const _isInterfaceDeclaration = isInterfaceDeclaration(node); // export interface XXX {}
		const _isFunctionDeclaration = isFunctionDeclaration(node); // export function XXX {}
		const _isTypeAliasDeclaration = isTypeAliasDeclaration(node); // export type x = ...
		if (_isEnumDeclaration || _isClassDeclaration || _isInterfaceDeclaration || _isFunctionDeclaration || _isTypeAliasDeclaration) {
			logger.verbose(' * found %s', SyntaxKind[node.kind]);

			let type = ExportKind.Unknown;

			if (_isEnumDeclaration) {
				type = ExportKind.Variable;
			} else if (_isClassDeclaration) {
				type = ExportKind.Class;
			} else if (_isInterfaceDeclaration || _isTypeAliasDeclaration) {
				type = ExportKind.Type;
			} else if (_isFunctionDeclaration) {
				type = ExportKind.Function;
			}

			if (this.api.isDefaultExport(node)) {
				collect.setDefault(node.name, node, type);
			} else if (node.name) {
				collect.add(node.name, node, type);
			} else {
				console.error(node);
				logger.error('missing name of %s', SyntaxKind[node.kind], showFile(node));
			}
			return;
		}

		if (isVariableStatement(node)) {
			// export const/let/var ...
			for (const { name } of node.declarationList.declarations) {
				for (const id of this.api.findingBindingType(name)) {
					if (this.api.idToString(id).length === 0) {
						continue;
					}

					logger.verbose(' * found variable %s', this.api.idToString(id));
					collect.add(id, node, ExportKind.Variable);
				}
			}

			return;
		}

		this.logger.error('Not handled node: %s: %s', SyntaxKind[node.kind], node.getText());
	}
}
