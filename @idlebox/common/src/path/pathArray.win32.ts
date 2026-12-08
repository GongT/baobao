import { Assertion, SoftwareDefectError } from '@idlebox/errors';
import { removeArrayItem } from './helpers.js';
import type { PathArray } from './pathArray.js';

/**
 * 处理类似"PATH"的值，Windows模式
 * - 分隔符是 `;`
 * - 路径使用 `\` 作为分隔符
 * - 不区分大小写
 */
export class PathArrayWin32 implements PathArray {
	private readonly order: string[] = []; // lowercase
	private readonly entries = new Map</* lowercase */ string, /* real */ string>();

	constructor(
		init: string | string[] = [],
		public readonly sep: string = ';',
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
		r.entries = new Map(this.entries);
		r.order = this.order.slice();
		return r;
	}

	get size() {
		return this.entries.size;
	}

	add(value: string, first: boolean = false, force: boolean = false) {
		let added = false;
		for (const part of this.split(value, first)) {
			const lower = part.toLowerCase();
			const exists = this.entries.get(lower);
			if (exists) {
				if (exists !== part) {
					// 大小写改变了
					this.entries.set(lower, part);
				}
				if (force) {
					// 删除原来的位置
					removeArrayItem(this.order, lower);
				} else {
					continue;
				}
			} else {
				this.entries.set(lower, part);
				added = true;
			}

			if (first) {
				this.order.unshift(lower);
			} else {
				this.order.push(lower);
			}
		}
		return added;
	}

	delete(value: string) {
		let anyRet = false;
		for (const part of this.split(value)) {
			const lower = part.toLowerCase();
			const exists = this.entries.get(lower);
			if (!exists) return false;

			this.entries.delete(lower);
			if (!removeArrayItem(this.order, lower)) {
				throw new SoftwareDefectError(`删除未找到对应元素: ${lower}`);
			}
			anyRet = true;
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
		const lower = this.normalize(value).toLowerCase();
		return this.entries.has(lower);
	}

	toString(): string {
		return this.toArray().join(this.sep);
	}

	toArray(): string[] {
		return [...this.values()];
	}

	[Symbol.iterator]() {
		return this.values();
	}

	normalize(value: string): string {
		let p = value.replaceAll('/', '\\');
		while (p.endsWith('\\')) {
			p = p.slice(0, -1);
		}
		return p;
	}

	values() {
		return this.order[Symbol.iterator]().map((lower) => {
			return this.entries.get(lower) ?? lower;
		});
	}

	joinpath(part: string) {
		return this.values().map((p) => `${p}\\${part.replaceAll('/', '\\')}`);
	}

	clear() {
		this.order.length = 0;
		this.entries.clear();
	}
}
