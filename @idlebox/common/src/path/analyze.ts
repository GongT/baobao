import { uncRegex, winDeviceRegex } from '#path-regexp';
import { Assertion, ImpossibleError, type IErrorOptions } from '@idlebox/errors';
import { isWindows } from '../platform/os.js';
import { analyzePathWin32, Win32PathKind } from './analyze.win32.js';

const continuesSep: Record<string, RegExp> = {
	'/': /\/{2,}/g,
	'\\': /[\\/]{2,}|\/+/g,
};

/**
 */
export enum PathKind {
	/**
	 * URL，例如 http://example.com:8080/path & ftp://example.com/path
	 * 不检查schema是否合理
	 * 注意这也包括file:路径
	 */
	url,
	/**
	 * windows典型路径 C:\path\to\file 或者 C:relative\path
	 */
	win,
	/**
	 * 普通路径，例如 /path/to/file
	 */
	unix,
	/**
	 * CIFS 路径，例如 \\server\share\path
	 */
	cifs,
	/**
	 * DOS 设备路径，例如
	 *  - \\.\C:\path
	 *  - \\?\Volume{...}\path
	 *  - \\.\UNC\server\share
	 */
	device,
}

export class PathNotAbsoluteError extends Assertion {
	constructor(
		public readonly path: string,
		opts?: IErrorOptions,
	) {
		super(`非绝对路径: ${path}`, opts);
	}
}

/**
 */
export interface IPathDesc {
	/**
	 * 原始输入的字符串
	 */
	readonly $input: string;
	/**
	 * 目录分隔符 \ 或 /
	 * 以首个发现的斜杠方向为准:
	 *  - 如果是 `\`，则`/`也会被转换为`\` (win32行为)
	 *  - 如果是 `/`，则`\`**不会**被转换为 `/` (posix行为)
	 *  - 如果没有斜杠，则为 `/`
	 * 部分类型不支持`\`，analyzePath时就会报错，例如 URL
	 */
	readonly sep: string;
	/**
	 * 路径类型
	 */
	readonly kind: PathKind;
	/**
	 * 是否为绝对路径
	 */
	readonly isAbsolute: boolean;
	/**
	 * 根目录部分，例如 `http://example.com:8080`、`\\?\UNC\server\share`、`\\.\C:\` 等
	 * 对于CIFS和Win32绝对路径，根目录部分会被强制转换为统一形式，例如 `C:\` 会被转换为 `\\?\C:\`
	 *
	 * 如果是相对路径，则为undefined
	 * **例外: Win32驱动器本地路径 `C:relative\path`，其prefix为 `C:`，path为 `.\relative\path`**
	 */
	readonly prefix?: string;
	/**
	 * 路径部分，例如 `path/to/file.txt`
	 * 如果是相对路径，则为相对路径字符串，例如 `../path/to/file.txt`，如果输入没有前导 `./` 或 `../`，则会自动添加 `./` 前缀
	 * 如果是URL，不包含qs和hash
	 */
	readonly path: string;
	/**
	 * 如果是网络 URL，则为 URL 对象，其他类型为undefined
	 */
	readonly url?: URL;

	/**
	 * 返回用/分割的路径
	 */
	toPosix(): string;

	/**
	 * 返回用\分割的路径
	 */
	toWin32(): string;

	/**
	 * @throws {PathNotAbsoluteError} 如果是相对路径，抛出异常
	 */
	assertAbsolute(): void;
}

const sepRegex = /[\\/]/;
const isUrl = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * 对路径字符串进行分析，返回各种信息。支持以下类型的路径:
 *
 *  - Unix绝对路径: `/path/to/file`
 *  - 相对路径: `./path/to/file`, `..\path\to\file`
 *  - URL: `schema://host:port/path?qs#hash`
 *  - UNC/CIFS: `\\?\UNC\server\share\path`, `\\server\share\path`
 *  - DOS设备: `\\.\C:\path`, `\\?\Volume{...}\path`
 *  - Win32绝对路径/驱动器本地路径: `C:\path\to\file`, `c:relative\path`
 *
 * @param input 路径字符串
 * @param isWin 是否为Windows平台，默认根据当前平台判断
 *   - 影响以/开头的路径的解析方式，其他类型的路径不受影响
 *   - 传入会强制设置sep，否则根据首个斜杠的方向设置sep
 * @returns 路径描述对象
 * @throws 如果路径字符串不合法，则抛出异常
 */
export function analyzePath(input: string, isWin?: boolean): IPathDesc {
	if (isUrl.test(input)) {
		return new PathInfoUrl(input);
	}
	const sep = detectSep(input, isWin);
	const winType = analyzePathWin32(input);
	if (winType === Win32PathKind.RootRelativePath) {
		// 最普通的绝对路径（以/开头）
		if (isWin ?? isWindows) {
			// 但在windows下，/开头的路径是相对路径
			return new PathInfoNormal(input, sep, false);
		} else {
			return new PathInfoNormal(input, sep, true);
		}
	} else if (winType === Win32PathKind.CurrentRelativePath) {
		// 最普通的相对路径
		return new PathInfoNormal(input, sep, false);
	} else if (winType === Win32PathKind.DriveRelativePath) {
		return new PathInfoDriveRelative(input, sep);
	} else if (winType === Win32PathKind.DevicePath) {
		return new PathInfoWinDevice(PathKind.device, input, sep);
	} else if (winType === Win32PathKind.UNCPath) {
		return new PathInfoWinDevice(PathKind.cifs, input, sep);
	} else if (winType === Win32PathKind.DOSPath) {
		return new PathInfoWinDevice(PathKind.win, input, sep);
	} else {
		// 不应发生
		throw new ImpossibleError(`无法分析路径: ${input}`);
	}
}

/**
 * 在windows平台下处理Windows特有路径，允许两种分隔符混用
 * 在非windows平台下，\会被当作普通字符处理，也不会匹配Windows特有路径
 * @param input 路径字符串
 * @param isWin 是否为Windows平台，默认根据当前平台判断
 */
export function analyzePathNative(input: string, isWin = isWindows): IPathDesc {
	if (isUrl.test(input)) {
		return new PathInfoUrl(input);
	}
	if (isWin) {
		const sep = '\\';
		const winType = analyzePathWin32(input);

		if (winType === Win32PathKind.RootRelativePath) {
			return new PathInfoNormal(input, sep, false);
		} else if (winType === Win32PathKind.CurrentRelativePath) {
			return new PathInfoNormal(input, sep, false);
		} else if (winType === Win32PathKind.DriveRelativePath) {
			return new PathInfoDriveRelative(input, sep);
		} else if (winType === Win32PathKind.DevicePath) {
			return new PathInfoWinDevice(PathKind.device, input, sep);
		} else if (winType === Win32PathKind.UNCPath) {
			return new PathInfoWinDevice(PathKind.cifs, input, sep);
		} else if (winType === Win32PathKind.DOSPath) {
			return new PathInfoWinDevice(PathKind.win, input, sep);
		} else {
			// 不应发生
			throw new ImpossibleError(`无法分析路径: ${input}`);
		}
	} else {
		const abs = input.at(0) === '/';
		return new PathInfoNormal(input, '/', abs);
	}
}

function detectSep(input: string, isWin?: boolean): string {
	if (isWin !== undefined) {
		return isWin ? '\\' : '/';
	}
	const m = sepRegex.exec(input);
	if (m) {
		return m[0];
	}
	return '/';
}

abstract class BasePathInfo {
	abstract readonly $input: string;
	abstract readonly prefix: string;
	abstract readonly path: string;

	toPosix(): string {
		return (this.prefix + this.path).replaceAll('\\', '/');
	}
	toWin32(): string {
		return (this.prefix + this.path).replaceAll('/', '\\');
	}
	assertAbsolute(): void {
		throw new PathNotAbsoluteError(this.$input);
	}
}

class PathInfoUrl extends BasePathInfo implements IPathDesc {
	public readonly url: URL;
	constructor(public readonly $input: string) {
		super();
		this.url = new URL($input);
	}
	readonly sep = '/';
	readonly kind = PathKind.url;
	readonly isAbsolute = true;
	get prefix(): string {
		return this.url.origin;
	}
	get path(): string {
		return this.url.pathname;
	}
	override toPosix(): string {
		return this.url.href;
	}
	override toWin32(): string {
		return this.url.href;
	}
}

// 卷本地相对路径
class PathInfoDriveRelative extends BasePathInfo implements IPathDesc {
	constructor(
		public readonly $input: string,
		public readonly sep: string,
	) {
		super();
		this.prefix = $input.slice(0, 2).toUpperCase(); // C:
		this.path = $input.slice(2).replace(continuesSep[sep], sep);
		if (this.path.at(0) !== '.') {
			this.path = `.${sep}${this.path}`;
		}
		this.$input = `${this.prefix}${this.path}`;
	}
	readonly kind = PathKind.win;
	readonly isAbsolute = false;
	readonly prefix: string;
	readonly path: string;
}

class PathInfoWinDevice extends BasePathInfo implements IPathDesc {
	readonly isAbsolute = true;
	readonly prefix: string;
	readonly path: string;

	constructor(
		public readonly kind: PathKind,
		public readonly $input: string,
		public readonly sep: string,
	) {
		super();

		if (kind === PathKind.win) {
			const l = $input.slice(0, 2).toUpperCase(); // C:
			this.prefix = `${sep}${sep}.${sep}${l}`;
			this.path = $input.slice(2).replace(continuesSep[sep], sep);
		} else if (kind === PathKind.cifs) {
			const m = uncRegex.exec($input);
			if (!m?.groups) {
				throw new ImpossibleError(`无法分析UNC路径: ${$input}`);
			}
			this.prefix = `${sep}${sep}.${sep}UNC${sep}${m.groups.domain}${sep}${m.groups.share}`;
			this.path = $input.slice(m[0].length).replace(continuesSep[sep], sep);
		} else {
			const m = winDeviceRegex.exec($input);
			if (!m?.groups) {
				throw new ImpossibleError(`无法分析DOS设备路径: ${$input}`);
			}
			this.prefix = `${sep}${sep}.${sep}${m.groups.device.toUpperCase()}`;
			this.path = $input.slice(m[0].length).replace(continuesSep[sep], sep);
		}
	}
}

class PathInfoNormal extends BasePathInfo implements IPathDesc {
	readonly kind = PathKind.unix;
	readonly prefix: string;
	readonly path: string;

	constructor(
		public readonly $input: string,
		public readonly sep: string,
		public isAbsolute: boolean,
	) {
		super();

		if (isAbsolute) {
			this.prefix = '';
			this.path = $input.replace(continuesSep[sep], sep);
		} else {
			this.prefix = '';
			this.path = $input.replace(continuesSep[sep], sep);
			const fc = this.path.at(0);
			if (fc !== '.' && fc !== sep) {
				this.path = `.${sep}${this.path}`;
			}
		}
	}
}
