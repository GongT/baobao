import { relative } from 'node:path';
import type { BindingName, Identifier, ModuleExportName, Node, StringLiteral } from 'typescript/unstable/ast';
import { getJSDocTags, SyntaxKind } from 'typescript/unstable/ast';
import { isArrayBindingPattern, isIdentifier, isObjectBindingPattern, isOmittedExpression } from 'typescript/unstable/ast/is';

export class ApiHost {
	static relativePosix(from: string, to: string): string {
		return relative(from, to).replace(/\\/g, '/');
	}

	isTagMatch(node: Node, tags: readonly string[]) {
		for (const item of getJSDocTags(node)) {
			const name = ApiHost.idToString(item.tagName).toLowerCase();
			if (tags.includes(name)) {
				return name;
			}
		}
		return undefined;
	}

	static idToString(id: Identifier | ModuleExportName) {
		return id.text;
	}

	idToString(id: Identifier) {
		return id.text;
	}

	nameToString(name: Identifier | StringLiteral | ModuleExportName) {
		if (isIdentifier(name)) {
			return name.text;
		}
		return name.text;
	}

	isExported(node: Node) {
		return hasModifier(node, SyntaxKind.ExportKeyword);
	}

	isDefaultExport(node: Node) {
		return hasModifier(node, SyntaxKind.DefaultKeyword);
	}

	findingBindingType(node: BindingName): Identifier[] {
		const ret: Identifier[] = [];
		if (isObjectBindingPattern(node)) {
			for (const element of node.elements) {
				if (element.name) ret.push(...this.findingBindingType(element.name));
			}
		} else if (isArrayBindingPattern(node)) {
			for (const element of node.elements) {
				if (!isOmittedExpression(element) && element.name) {
					ret.push(...this.findingBindingType(element.name));
				}
			}
		} else if (isIdentifier(node)) {
			ret.push(node);
		}
		return ret;
	}
}

function hasModifier(node: Node, kind: SyntaxKind) {
	if (!('modifiers' in node) || !Array.isArray(node.modifiers)) {
		return false;
	}
	return node.modifiers.some((modifier: unknown) => typeof modifier === 'object' && modifier !== null && 'kind' in modifier && modifier.kind === kind);
}
