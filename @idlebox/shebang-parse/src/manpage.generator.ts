// import type { GenerateContext } from '@build-script/codegen';
import { execa } from 'execa';

const argReg = /^\s*-{1,2}\S+.+/m;
const argSingle = /(?:^|\s+)(-{1,2}[^\s[=,]+)/g;

export async function generate() {
	const help = await execa({
		env: { LC_ALL: 'C', TERM: 'dumb' },
		all: true,
		encoding: 'utf8',
	})`env --help`;
	const text = help.all;

	const flags: Record<string, string> = {};
	const values: Record<string, string> = {};
	for (const line of text.split('\n')) {
		if (!argReg.test(line)) continue;

		// console.log('>"%s"<', line);
		const names = [];
		let hasValue = false;
		for (const match of line.matchAll(argSingle)) {
			const arg = match[1];
			const endIdx = match.index + match[0].length;
			const next = line.slice(endIdx);

			if (next[0] === '=' || next.slice(0, 2) === '[=') {
				hasValue = true;
			}
			// console.log(`arg: ${arg}[${arg.length}], next: ${next}/[${endIdx}], hasValue: ${hasValue}`);
			names.push(arg);
		}
		if (hasValue) {
			for (const name of names) values[name] = line;
		} else {
			for (const name of names) flags[name] = line;
		}
	}

	if (!Object.keys(flags).length || !Object.keys(values).length) {
		console.error('man 输出结果:');
		console.error('--------------------------------');
		console.error(text);
		console.error('--------------------------------');
		throw new Error('在man page中无法找到任何flag或参数');
	}

	return `
/**
 * /usr/bin/env 的flag参数
 */
export const envFlagArgs: ReadonlyArray<string> = [
${print(flags)}
];

/**
 * /usr/bin/env 的有值参数
 */
export const envValueArgs: ReadonlyArray<string> = [
${print(values)}
];
`;
}

function print(obj: Record<string, string>) {
	return Object.entries(obj)
		.map(([key, value]) => {
			return `	'${key}', /* ${value} */`;
		})
		.join('\n');
}
