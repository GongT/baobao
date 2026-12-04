import type { IParamDefineCommand, IParamDefineFlag, IParamDefinePosition, IParameterDefinition } from '../types.js';
import { flagReg } from './tokenize.js';

export type IParamDescFlag = {
	// flags 是带 - 的
	flags: string[];
	single: boolean;
	id: string;
};
export type IParamDescRange = {
	from: number;
	to: number;
	id: string;
};
export type IParamDescCmd = {
	cmd: readonly string[];
	level: number;
	id: string;
};
export type IParamDesc = IParamDescFlag | IParamDescRange | IParamDescCmd;

function isNumberArray(definition: IParameterDefinition): definition is IParamDefinePosition {
	return Array.isArray(definition) && typeof definition[0] === 'number';
}

function isCommandDefine(definition: IParameterDefinition): definition is IParamDefineCommand {
	return typeof definition === 'object' && 'level' in definition && 'commands' in definition;
}

export function normalizeParameterDescriptionRange(definition: IParameterDefinition): IParamDescRange {
	const r = normalizeParameterDescription(definition);
	if (!isRange(r)) {
		throw new TypeError(`应当是范围，但实际得到: ${r.id}`);
	}
	return r;
}
export function normalizeParameterDescriptionFlag(definition: IParameterDefinition): IParamDescFlag {
	const r = normalizeParameterDescription(definition);
	if (!isFlags(r)) {
		throw new TypeError(`应当是标志，但实际得到: ${r.id}`);
	}
	return r;
}

export function normalizeParameterDescription(definition: IParamDefineCommand): IParamDescCmd;
export function normalizeParameterDescription(definition: IParamDefinePosition): IParamDescRange;
export function normalizeParameterDescription(definition: IParamDefineFlag): IParamDescFlag;
export function normalizeParameterDescription(definition: IParameterDefinition): IParamDesc;
export function normalizeParameterDescription(definition: IParameterDefinition): IParamDesc {
	if (isCommandDefine(definition)) {
		if (definition.commands.length === 0 || definition.level < 1) {
			throw new TypeError(`命令定义至少需要一个命令且层级必须大于或等于 1`);
		}
		return {
			cmd: definition.commands,
			level: definition.level,
			id: `command<${definition.level}:${definition.commands.join('|\u200B')}>`,
		} satisfies IParamDescCmd;
	}

	if (!definition.length) {
		throw new TypeError('参数定义不能为空');
	}
	if (typeof definition === 'string') {
		test(definition);
		return { flags: [definition], single: true, id: `flag<${definition}>` } satisfies IParamDescFlag;
	} else if (isNumberArray(definition)) {
		const [from, count] = definition;
		if (from < 0) {
			throw new TypeError(`范围起点不能为负数: ${from}`);
		}
		const to = from + (count ?? Infinity);
		return { from, to, id: `range<${from}:${Number.isFinite(to) ? to : '∞'}>` } satisfies IParamDescRange;
	} else {
		for (const flag of definition) {
			test(flag);
		}
		return {
			flags: definition.slice(),
			single: false,
			id: `flags<${definition.join('|\u200B')}>`,
		} satisfies IParamDescFlag;
	}
}
function test(flag: string) {
	if (flag[0] !== '-') {
		throw new TypeError(`标志名称必须以 '-' 开头: ${flag}`);
	}
	if (flag[1] === '-') {
		if (flag.length < 3) {
			throw new TypeError(`长标志名称不能为空: ${flag}`);
		}
		if (flag.includes('=')) {
			throw new TypeError(`标志名称不能包含 =: ${flag}`);
		}
	} else if (flag.length !== 2) {
		throw new TypeError(`短标志必须是两个字符: ${flag}`);
	}

	const m = flagReg.exec(flag);
	if (!m) {
		throw new TypeError(`无效的标志: ${flag}`);
	}
	return flag;
}

export function isFlags(name: IParamDesc): name is IParamDescFlag {
	return 'flags' in name;
}
export function isRange(name: IParamDesc): name is IParamDescRange {
	return 'from' in name;
}
export function isCmd(name: IParamDesc): name is IParamDescCmd {
	return 'cmd' in name;
}
