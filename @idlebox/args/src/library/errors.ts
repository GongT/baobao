import { ProgramError, UsageError } from '@idlebox/errors';
import assert from 'node:assert/strict';
import { kindName, ParamKind } from '../constants.js';
import { customInspectSymbol, wrapStyle } from '../tools/color.js';
import type { Parameter } from './parameter.js';
import type { TToken } from './token.js';

function matchPos(index: number, args: readonly TToken[]) {
	for (const arg of args) {
		if (arg?.index === index) return true;
	}

	for (const arg of args) {
		const param = arg?.getBinding?.();
		if (!param) continue;
		for (const item of param.tokens) {
			if (item.index === index) return true;
		}
	}
	return false;
}

/**
 * 程序错误
 */
abstract class AbstractParameterError extends ProgramError {
	protected abstract _getMessage(): string;
	protected abstract explain(): string;
	private readonly _stackObject: StackTrace;

	constructor(
		public readonly parameter: Parameter,
		skip = 1,
	) {
		// 此错误的message和stack都被重写，所以传给父Error的消息不可能通过正常手段输出出去。但调试器可以查到是正常的。
		super('--你不应该看到这个-- (在调试器中除外)', { stack: false });

		// 删除这两个是为了保证getter会被调用（Error构造函数似乎会写入这两个属性）
		delete (this as any).message;
		// delete (this as any).stack;

		this._stackObject = new StackTrace(undefined, 1 + skip);
	}

	/**
	 * 此方法不会执行
	 * @ts-expect-error
	 */
	override get stack() {
		return `${this.message}\n${this._stackObject.getStack()}`;
	}

	/**
	 * 此方法不会执行
	 * @ts-expect-error
	 */
	override get message() {
		return `${this.name}: ${this._getMessage()}\n${this.explain()}`;
	}
}

/**
 * 输入错误
 */
abstract class AbstractArgumentError extends UsageError {
	protected abstract _getMessage(): string;
	private readonly _stackObject: StackTrace;

	constructor(
		private readonly tokens: readonly TToken[],
		skip = 1,
	) {
		super('--你不应该看到这个--');

		this.tokens = Array.isArray(tokens) ? tokens : [tokens];
		for (const item of this.tokens) {
			assert.ok(item.getParser());
		}

		this._stackObject = new StackTrace(undefined, 1 + skip);

		// 由于Error的构造函数会写入stack和message属性，所以这里删除它们以确保getter会被调用
		delete (this as any).stack;
		delete (this as any).message;
	}

	public get token() {
		return this.tokens[0];
	}

	/**
	 * 此方法不会执行
	 */
	override get stack() {
		return `${this.message}\n${this._stackObject.getStack()}`;
	}

	/**
	 * 此方法不会执行
	 */
	override get message() {
		return `${this.name}: ${this._getMessage()}\n${this.explain()}`;
	}

	get parser() {
		return this.token.getParser();
	}

	protected explain() {
		const color = shouldWriteColor();

		let explainArgs = color ? '\x1B[0m' : '';
		for (const [index, param] of this.parser.arguments.entries()) {
			if (matchPos(index, this.tokens)) {
				explainArgs += wrapStyle(color, '38;5;9;4:3', param.toString(), '0');
			} else {
				explainArgs += wrapStyle(color, '3', param.toString(), '0');
			}
			explainArgs += ' ';
		}
		return explainArgs;
	}
}

/**
 * 多余参数：
 *   - 要求单个参数，但是读取到了多个
 *   - 要求flag但有值
 *   - 位置参数不连续
 *   - 位置参数和子命令冲突
 */
export class Unexpected extends AbstractArgumentError {
	constructor(
		token: TToken,
		private readonly extra: string,
		skip = 1,
	) {
		super([token], 1 + skip);
	}

	protected override _getMessage() {
		return `${this.token?.toString()}: ${this.extra}`;
	}
}

interface DetailedChoice {
	readonly value: string;
	readonly description: string;
}

type Choices = ReadonlyArray<string> | ReadonlyArray<DetailedChoice>;

function formatChoice(choices: Choices): string {
	if (typeof choices[0] === 'string') {
		const c = choices as ReadonlyArray<string>;
		if (c.length < 10) {
			return ` ${c.join(', ')}`;
		} else {
			const list = [''];
			for (const item of c) {
				list.push(item);
			}
			return list.join('\n  - ');
		}
	} else {
		const list = [''];
		for (const item of choices as ReadonlyArray<DetailedChoice>) {
			list.push(`${item.value.padEnd(30)}(${item.description})`);
		}
		return list.join('\n  - ');
	}
}

/**
 * --flag=value 值不在可选项中
 */
export class UnexpectedChoice extends Unexpected {
	constructor(token: TToken, choices: Choices, skip = 1) {
		super(token, `未知参数, 可选项:${formatChoice(choices)}`, skip + 1);
	}
}

/**
 * 子命令不在可选项中
 */
export class UnexpectedCommand extends Unexpected {
	constructor(token: TToken, commands: Choices, skip = 1) {
		super(token, `未知子命令, 可选项:${formatChoice(commands)}`, skip + 1);
	}
}

/**
 * unused().length > 0
 */
export class Redundant extends Unexpected {
	constructor(token: TToken, skip = 1) {
		super(token, `多余参数`, skip + 1);
	}
}

/**
 * 多个参数之间存在冲突
 */
export class ConflictState extends AbstractArgumentError {
	constructor(prev: TToken, curr: TToken, skip = 1) {
		super([prev, curr], 1 + skip);
	}

	protected override _getMessage(): string {
		return `参数冲突`;
	}
}

export class Uncontentious extends Unexpected {
	constructor(
		public readonly last: TToken,
		curr: TToken,
		skip = 1,
	) {
		super(curr, '位置参数必须连续', 1 + skip);
	}
}

export interface IUsedBy {
	readonly argument: Parameter;
	readonly stack: StackTrace;
}
/**
 * 以不同方式用同一个参数
 *    之前是位置[2:]，现在是位置[3:]
 *    之前是--option >>value<<，现在是位置参数
 *    之前是[--flag]，现在是[--flag=value]
 */
export class Conflict extends AbstractParameterError {
	constructor(
		prev: Parameter,
		private readonly curr: Parameter,
		skip = 1,
	) {
		super(prev, 1 + skip);
	}

	protected override _getMessage(): string {
		if (this.curr.kind !== ParamKind.unknown && this.parameter.kind !== this.curr.kind) {
			return `用法冲突: ${kindName(this.parameter.kind)} 被再次用作 ${kindName(this.curr.kind)}`;
		} else {
			return `用法冲突: ${this.parameter._id} 被再次用作 ${this.curr._id}`;
		}
	}

	protected override explain(): string {
		const color = shouldWriteColor();

		const f_stack = this.parameter.firstUsageStack?.getStack() ?? '***没有堆栈信息***';
		return `${wrapStyle(color, '38;5;11', '之前的用法:', '39;2')}\n${f_stack}\n--`;
	}
}

export class StackTrace {
	declare private readonly stack: string;

	constructor(
		private readonly attchMessage?: string,
		private readonly skip = 1,
	) {
		Error.captureStackTrace(this);
	}

	getStack() {
		const s = this.stack
			.split('\n')
			.slice(this.skip + 1)
			.join('\n');
		if (this.attchMessage) {
			return `${this.attchMessage}\n${s}`;
		} else {
			return s;
		}
	}

	[customInspectSymbol]() {
		return '<StackTrace>';
	}
}
function truthy(value: string | undefined) {
	return value === '1' || value === 'true' || value === 'on' || value === 'yes';
}

function shouldWriteColor() {
	if (typeof process.env.FORCE_COLOR === 'undefined') {
		return !truthy(process.env.NODE_DISABLE_COLORS);
	}
	return process.env.FORCE_COLOR !== '0';
}
