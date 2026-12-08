import { isWindows } from '../platform/os.js';
import { PathArrayPosix } from './pathArray.posix.js';
import { PathArrayWin32 } from './pathArray.win32.js';

/**
 * PATH_SEPARATOR 是环境变量中表达数组时使用的分隔符。通常用于路径（尤其是Path）
 * 在 Windows 平台是 ';'，在其他平台是 ':'
 */
export const ENV_LIST_SEP = isWindows ? ';' : ':';

export interface PathArray {
	/**
	 * 分隔符，默认情况下，Windows 平台是 ';'，其他平台是 ':'
	 * 可在构造函数中传入自定义分隔符，但必须是单个字符
	 */
	readonly sep: string;

	/** 长度 */
	readonly size: number;

	/** 复制当前对象 */
	clone(): PathArray;

	/**
	 * 添加value到数组
	 * @param value 路径，允许传入单个路径或是字符串表达的数组（/a:/b:/c）
	 * @param first 是否将路径添加到数组的开头
	 * @param force 是否强制添加路径，即使它已经存在（将会移动到开头或末尾）
	 */
	add(value: string, first?: boolean, force?: boolean): boolean;

	/**
	 * 规范化路径
	 * - windows上将 / 改为 \
	 * - 其他平台什么也不做
	 */
	normalize(value: string): string;

	/**
	 * 重新初始化，清空所有路径
	 */
	clear(): void;
	/**
	 * 从对象中删除给定的路径
	 * @param value 路径，允许传入单个路径或是字符串表达的数组（/a:/b:/c）
	 * @returns 是否成功删除了至少一个路径
	 */
	delete(value: string): boolean;
	/**
	 * 检查当前对象中是否包含给定的路径
	 * @param value 路径，只允许传入单个
	 */
	has(value: string): boolean;

	/**
	 * 将给定的字符串按照路径分隔符拆分成数组，并对每个路径进行标准化
	 *
	 * 不修改当前对象
	 */
	split(value: string): string[];

	/**
	 * 转换成环境变量形式的字符串
	 */
	toString(): string;

	/**
	 * 获取当前对象的路径数组副本
	 */
	toArray(): string[];

	/**
	 * 递归遍历当前对象的路径数组
	 */
	[Symbol.iterator](): IterableIterator<string>;

	/**
	 * 获取当前对象的路径数组的迭代器
	 */
	values(): IterableIterator<string>;

	/**
	 * 将给定的路径部分拼接到当前对象的**每个**路径后
	 *
	 * 返回拼接结果，不修改当前对象
	 */
	joinpath(part: string): Iterable<string>;
}

interface PathArrayCtor {
	new (init?: string | string[], sep?: string): PathArray;
}

/**
 * 当前平台的{PathArray}实现
 *  - Windows 平台使用 {PathArrayWin32}
 * 	> * 不区分大小写
 *  > * 分隔符是 `;`
 *  - 其他平台使用 {PathArrayPosix}
 *  > * 分隔符是 `:`
 */
export const PathArray: PathArrayCtor = isWindows ? PathArrayWin32 : PathArrayPosix;
// biome-ignore lint/complexity/noUselessRename: TODO: autoindex 需要支持“来源文件在黑名单中”的情况
export { PathArrayPosix as PathArrayPosix, PathArrayWin32 as PathArrayWin32 };
