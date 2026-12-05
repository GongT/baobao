/**
 * windows版API
 * API参数不需要normalize
 */

import { Assertion, SoftwareDefectError } from '@idlebox/common';
import { toNamespacedPath } from 'node:path/win32';
import type { IPathInfo } from './types.js';

export function _toNamespacedPath(path: string) {
	return toNamespacedPath(path).replaceAll('\\', '/');
}

const posixSlash = /\//g;
const startingSlashes = /^[/\\]+/;

const invalidChars = /[\x00-\x1F<>"|?*]/; // 0-31是控制字符，这里缺少一个冒号
const containsSlash = /[\\/]/;

/**
 * 漏了一部分，已知的有:
 *
 * - \\a          无效
 * - \\?\\C:      多了个斜杠
 */
export function validate(path: string, file?: boolean): boolean {
	if (file && containsSlash.test(path)) {
		// 文件名含有斜杠
		return false;
	}
	if (invalidChars.test(path)) {
		// 包含非法字符
		return false;
	}

	const startSlash = path.match(startingSlashes)?.[0].length ?? 0;
	if (startSlash < 2) {
		// 非/开头、相对于驱动器的路径、带驱动器的绝对路径
		// 路径中唯一可能出现冒号的位置是驱动器部分，例如 C:abc
		return path.lastIndexOf(':') !== 1;
	} else if (startSlash === 2) {
		// 统一路径，唯一可能出现冒号的是驱动器部分，例如 \\?\C:abc
		return path.lastIndexOf(':') !== 5;
	} else {
		return false; // windows不允许这种
	}
}

const continueSlash = /\/{2,}|[\\/]+/g;
export function normalizeSlash(path: string): string {
	if (!path) throw new SoftwareDefectError('路径不能为空');
	if (startingSlashes.test(path)) {
		// biome-ignore lint/style/useTemplate: too simple
		return '/' + path.slice(1).replaceAll(continueSlash, '/');
	} else {
		return path.replaceAll(continueSlash, '/');
	}
}

// 普通卷名 (例如 C:\)
const _winDriveRootRegex = /[A-Z]:\//i;
// UNC 根路径 (例如 \\server\share\)
const _winUncRootRegex = /\/{2}[^.?][^/]*\/[^/:]+\/?/i;
// 统一卷名 (例如 \\?\C:\ 和 \\?\Volume{...}\)
const _winUniDriveRootRegex = /\/{2}[.?]\/(?:[A-Z]:|Volume{[^}]+})\//i;
// 统一UNC 根路径 (例如 \\?\UNC\server\share\)
const _winUniUncRootRegex = /\/{2}[.?]\/UNC\/[^/]+\/[^/:]+\/?/i;

/** @__NO_SIDE_EFFECTS__ */
function merge() {
	return [_winUniDriveRootRegex.source, _winUniUncRootRegex.source, _winDriveRootRegex.source, _winUncRootRegex.source].join('|');
}

const winRootRegex = /* @__PURE__ */ new RegExp(`^(?:${merge()})$`, 'i');
const winAbsoluteRegex = /* @__PURE__ */ new RegExp(`^(?:${merge()})`, 'i');

function splitLow(path: string): IPathInfo | undefined {
	const match = path.match(winAbsoluteRegex);
	if (!match) return undefined;
	let root = match[0];
	if (!root.endsWith('/')) {
		root += '/';
	}
	return {
		root,
		path: path.slice(root.length),
	};
}

export function _split(path: string): IPathInfo {
	const r = splitLow(path);
	Assertion.ok(r, `异常路径，此调用应已经保证路径是可分割的，但实际不行: ${path}`);
	return r;
}

export function _isRoot(path: string) {
	return winRootRegex.test(path);
}

/**
 * 一般认为 windows 下的 /x/y/z 是绝对路径
 * 但这种路径实际上有歧义，它会根据当前驱动器的上下文来解析。
 * 所以特别排除这种情况，其他情况与标准库尽可能一致。
 */
export function _isAbsolute(path: string): boolean {
	return winAbsoluteRegex.test(path);
}

export function _rootOf(path: string): string {
	const m = path.match(winAbsoluteRegex);
	if (!m) {
		throw new Error(`异常根路径: ${path}`);
	}
	return m[0];
}

export function _dirname(path: string): string {
	const sp = _split(path);
	let dir = sp.path;
	if (dir.endsWith('/')) {
		dir = dir.slice(0, -1);
	}
	const idx = dir.lastIndexOf('/');
	if (idx === -1) {
		dir = '';
	} else {
		dir = dir.slice(0, idx + 1);
	}
	return dir ? `${sp.root}${dir}` : sp.root;
}

export function toPlatform(path: string): string {
	return path.replace(posixSlash, '\\');
}
