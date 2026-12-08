import { dirname, resolve } from 'node:path';

export function nodeResolvePathArray(from: string, file = 'node_modules') {
	const ret: string[] = [];
	let next;
	while (true) {
		ret.push(resolve(from, file));
		next = dirname(from);
		if (next === from) break;
		from = next;
	}
	return ret;
}
