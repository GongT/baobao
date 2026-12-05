/**
 * posix版API
 * API参数不需要normalize
 */

import { Assertion, SoftwareDefectError } from '@idlebox/common';
import type { IPathInfo } from './types.js';
export { normalize as _toNamespacedPath } from 'node:path/posix';

const continueSlash = /\/{2,}/g;

/**
 * posix路径只需把连续多个/合并为一个，没有其他要做的
 */
export function normalizeSlash(path: string): string {
	if (!path) throw new SoftwareDefectError('路径不能为空');
	return path.replaceAll(continueSlash, '/');
}

export function validate(path: string, file?: boolean): boolean {
	if (path.includes('\0')) return false;
	if (file) return !path.includes('/');
	return true;
}

export function _isRoot(path: string): boolean {
	return path === '/';
}

export function _isAbsolute(path: string): boolean {
	return path.startsWith('/');
}

export function _rootOf(_path: string): string {
	return '/';
}

export function _dirname(path: string): string {
	if (path === '/') {
		return path;
	}

	if (path.endsWith('/')) {
		path = path.slice(0, -1);
	}

	const last = path.lastIndexOf('/');
	if (last === 0) {
		return '/';
	}

	Assertion.ok(last !== -1, `异常路径状态: ${path}`);
	return path.slice(0, last); // with trailing slash removed
}

export function _split(path: string): IPathInfo {
	return {
		root: '/',
		path: path.slice(1),
	};
}

export function toPlatform(path: string): string {
	return path;
}
