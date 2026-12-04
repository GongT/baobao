// import type { GenerateContext } from '@build-script/codegen';
import { execa } from 'execa';

const argReg = /^\s*-{1,2}\S+.+/m;
const argSingle = /(?:^|\s+)(-{1,2}[^\s[=,]+)/g;

export async function generate() {
	const manRaw = await execa({ env: { LC_ALL: 'C' } })`env --help`;

	const flags = [];
	const values = [];
	for (const line of manRaw.stdout.split('\n')) {
		if (!argReg.test(line)) continue;
		const optionPart = line.split(/\s{2,}/).slice(0, 2).join(' ');

		// console.log('>"%s"<', line);
		const names = [];
		let hasValue = false;
		for (const match of optionPart.matchAll(argSingle)) {
			const arg = match[1];
			const endIdx = match.index + match[0].length;
			const next = optionPart.slice(endIdx);

			if (next[0] === '=' || next.slice(0, 2) === '[=') {
				hasValue = true;
			}
			// console.log(`arg: ${arg}[${arg.length}], next: ${next}/[${endIdx}], hasValue: ${hasValue}`);
			names.push(arg);
		}
		if (hasValue) {
			values.push(...names);
		} else {
			flags.push(...names);
		}
	}

	if (!flags.length || !values.length) {
		console.error('env --help 输出结果:');
		console.error('--------------------------------');
		console.error(manRaw.stdout);
		console.error('--------------------------------');
		throw new Error('在 env --help 中无法找到任何flag或参数');
	}

	return `
/**
 * /usr/bin/env 的flag参数
 */
export const envFlagArgs = ${JSON.stringify(flags, null, 4)} as const;

/**
 * /usr/bin/env 的有值参数
 */
export const envValueArgs = ${JSON.stringify(values, null, 4)} as const;
`;
}
