import { customInspectSymbol } from '../tools/color.js';
import { isFlags, isRange, type IParamDesc } from '../tools/param-desc.js';
import { Conflict } from './errors.js';
import { Parameter } from './parameter.js';

// 新范围[desc.from, desc.to)，已有范围[from, to)
function isRangeOverlap(desc: { from: number; to: number }, exist_left: number, exists_right: number): boolean {
	// 如果新范围的结束小于等于已有范围的开始，或新范围的开始大于等于已有范围的结束，则不冲突
	// 否则冲突
	return !(desc.to <= exist_left || desc.from >= exists_right);
}

/**
 * 形参数组
 */
export class ParameterHolder {
	/**
	 * flag包含有无参数两者
	 */
	private flags = new Map<string, Parameter>();
	private ranges = new Map<[number, number], Parameter>();
	private commands: Parameter[] = [];

	private readonly _known = new Map<string, Parameter>();

	singleton(desc: IParamDesc): Parameter {
		const created = new Parameter(desc);
		const existing = this._known.get(created._id);
		if (existing) {
			if (existing._id !== created._id) {
				throw new Conflict(existing, created);
			} else {
				// 完全相同
				return existing;
			}
		}
		this._known.set(created._id, created);

		if (isFlags(desc)) {
			for (const name of desc.flags) {
				const conflict = this.flags.get(name);
				if (conflict) {
					throw new Conflict(conflict, created);
				}
				this.flags.set(name, created);
			}
		} else if (isRange(desc)) {
			for (const [[left, right], existing] of this.ranges.entries()) {
				if (isRangeOverlap(desc, left, right)) {
					throw new Conflict(existing, created);
				}
			}
			this.ranges.set([desc.from, desc.to], created);
		} else {
			if (this.commands.length + 1 !== desc.level) {
				throw new TypeError(`无法在第 ${desc.level} 层创建命令，当前已有 ${this.commands.length} 层`);
			}
			this.commands.push(created);
		}

		return created;
	}

	/**
	 * 查找flag
	 */
	find(flagString: string): Parameter | undefined {
		// console.log(`find: ${flagString}`, this.flags);
		return this.flags.get(flagString);
	}

	[customInspectSymbol]() {
		return {
			flags: [...this.flags.values()],
			ranges: [...this.ranges.values()],
			commands: [...this.commands.values()],
		};
	}
}
