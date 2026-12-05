import { Assertion } from '@idlebox/common';

const lastSlash = /\/$/;

export class RelativePathError extends Error {
	constructor(path?: string) {
		super(`路径不是绝对路径: ${path}`);
	}
}

export interface IPathInfo {
	/**
	 * 路径中除去根目录部分的剩余路径
	 * 例如对于路径 C:/Windows/System32，根目录为 C:/
	 * posix上始终是 /
	 */
	readonly root: string;
	/**
	 * 路径中除去根目录部分的剩余路径
	 * 例如对于路径 C:/Windows/System32，根目录为 C:/，剩余路径为 Windows/System32
	 */
	readonly path: string;
}

/**
 * 提供路径处理的统一接口，包装node:path
 */
export interface IPathApi extends IPathNormalizedApi {
	/**
	 * 断言路径为绝对路径，如果不是则抛出错误
	 *
	 * 是就返回绝对路径，并且会执行:
	 * - normalizeSlash
	 * - 清理并逻辑解析.和..
	 * - win32还会添加namespace前缀（例如 \\?\C:\）
	 */
	assertAbsolute(path: string): string;
	/**
	 * 将路径拆分为根目录和剩余路径
	 * 必须传入绝对路径
	 */
	split(path: string): IPathInfo;
	/**
	 * 判断路径是否为根路径
	 */
	isRoot(path: string): boolean;
	/**
	 * 判断路径是否为绝对路径
	 */
	isAbsolute(path: string): boolean;
	/**
	 * 获取路径的根目录 (例如 C:/ 或 //server/share)
	 * 必须传入绝对路径
	 */
	rootOf(path: string): string;
	/**
	 * 获取路径的上级目录 (例如 C:/Windows -> C:/)
	 * 必须传入绝对路径
	 */
	dirname(path: string): string;
	/**
	 * 判断path是否包含在container中，不考虑存在符号链接等情况
	 * 必须传入绝对路径
	 */
	contains(container: string, path: string): boolean;
}

interface IPathNormalizedApi {
	/**
	 * 将路径中的反斜杠转换为正斜杠，连续的斜杠会被合并为一个，结尾的斜杠会被删掉
	 * 不检查路径是否合法
	 * windows上也不处理 文件以.或空格结尾 的情况（实际读写不会有问题）
	 */
	normalizeSlash(path: string): string;
	/**
	 * 将路径转为平台对应的格式，例如在windows上会将正斜杠转换回反斜杠
	 */
	toPlatform(path: string): string;
	/**
	 * 检验文件名或路径
	 * posix只有 \0 字符是非法的
	 * win32不允许控制符和一些可显示的符号
	 *
	 * 控制字符可通过 [System.IO.Path]::GetInvalidPathChars() | foreach { [system.Text.Encoding]::UTF8.GetBytes($_) } 列出
	 * 还有一些特殊符号如 < > : " | ? * 其中 | 在上面命令已经列出
	 *
	 * 如果是windows路径，且以斜线开头，还会检查路径的开头是否符合UNC或统一路径的规范，例如不可以是 ///abc 这样的
	 *
	 * @param path 要检验的路径
	 * @param file 是否为文件名，默认为 false 表示路径
	 */
	validate(path: string, file?: boolean): boolean;

	_split(path: string): IPathInfo;
	_isRoot(path: string): boolean;
	_isAbsolute(path: string): boolean;
	_rootOf(path: string): string;
	_dirname(path: string): string;
	_toNamespacedPath(path: string): string;
}

/** @internal */
export function makePathApi(platform: IPathNormalizedApi, common: typeof import('./mpath.unified.js')): IPathApi {
	const convertSlash = platform.normalizeSlash;
	const assertAbsolute = (path: string) => {
		path = convertSlash(path);
		Assertion.ok(platform._isAbsolute(path), `路径不是绝对路径: "${path}"`);
		return platform._toNamespacedPath(path);
	};
	const r: IPathApi = {
		...platform,
		...common,
		assertAbsolute: assertAbsolute,
		isRoot(path: string) {
			return platform._isRoot(convertSlash(path));
		},
		isAbsolute(path: string) {
			return platform._isAbsolute(convertSlash(path));
		},
		rootOf(path: string) {
			return platform._rootOf(assertAbsolute(path));
		},
		dirname(path: string) {
			return platform._dirname(assertAbsolute(path));
		},
		split(path: string) {
			return platform._split(assertAbsolute(path));
		},
		contains(container: string, path: string) {
			container = assertAbsolute(container).replace(lastSlash, '');
			path = assertAbsolute(path);
			// 完全相同
			if (container === path) return true;

			// 开头相同
			if (!path.startsWith(container)) return false;

			// 下一个字符是/或结束
			const nextChar = path.charAt(container.length);
			if (nextChar && nextChar !== '/') return false;
			return true;
		},
	};
	Object.freeze(r);
	return r;
}
