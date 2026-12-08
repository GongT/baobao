import { Assertion } from '@idlebox/errors';
import { removeArrayItem } from './helpers.js';
import type { PathArray } from './pathArray.js';

/**
 * 处理类似"PATH"的值，Posix模式
 * - 分隔符是 `:`
 */
export class PathArrayPosix implements PathArray {
	private readonly array: string[] = [];

	constructor(
		init: string | string[] = [],
		public readonly sep: string = ':',
	) {
		Assertion.equals(sep.length, 1, '分隔符必须是单个字符');
		if (init.length) {
			if (Array.isArray(init)) {
				for (const item of init) {
					this.add(item);
				}
			} else {
				this.add(init);
			}
		}
	}

	clone(): PathArray {
		const Cls = this.constructor as any;
		const r = new Cls();
		r.array.push(...this.array);
		return r;
	}

	get size() {
		return this.array.length;
	}

	add(value: string, first: boolean = false, force: boolean = false) {
		let added = false;
		for (const part of this.split(value, first)) {
			const current = this.array.indexOf(part);
			if (current >= 0) {
				if (force) {
					// 删除原来的位置
					this.array.splice(current, 1);
				} else {
					continue;
				}
			} else {
				added = true;
			}
			if (first) {
				this.array.unshift(part);
			} else {
				this.array.push(part);
			}
		}
		return added;
	}

	// protected _add(normalizedPath: string, prepend: boolean = false) {
	// 	if (this.array.includes(normalizedPath)) return false;
	// 	if (prepend) {
	// 		this.array.unshift(normalizedPath);
	// 	} else {
	// 		this.array.push(normalizedPath);
	// 	}
	// 	return true;
	// }

	delete(value: string) {
		let anyRet = false;
		for (const part of this.split(value)) {
			const d = removeArrayItem(this.array, part);
			anyRet = d || anyRet;
		}
		return anyRet;
	}

	split(value: string, rev = false): string[] {
		const r = value.split(this.sep).map((e) => this.normalize(e));
		if (rev) {
			r.reverse();
		}
		return r;
	}

	has(value: string) {
		return this.array.includes(this.normalize(value));
	}

	toString(): string {
		return this.array.join(this.sep);
	}

	toArray(): string[] {
		return this.array.slice();
	}

	[Symbol.iterator]() {
		return this.array.values();
	}

	normalize(value: string): string {
		while (value.endsWith('/')) {
			value = value.slice(0, -1);
		}
		return value;
	}

	values() {
		return this.array.values();
	}

	joinpath(part: string) {
		return this.array.map((p) => `${p}/${part}`);
	}

	clear() {
		this.array.length = 0;
	}
}
