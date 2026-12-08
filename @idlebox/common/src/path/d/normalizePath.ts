import { ErrorWithCode } from '@idlebox/errors';
import { analyzePath, PathKind } from '../analyze.js';

/**
 * replace // to /
 * replace \ to /
 * remove ending /
 * @deprecated 等待重写
 */
export function normalizePath(p: string) {
	const r = analyzePath(p);

	if (r.prefix === undefined) {
		return r.path;
	}
	return `${r.prefix}/${r.path}`;
}

/**
 * @deprecated 等待重写
 */
export function relativePath(from: string, to: string) {
	const r1 = analyzePath(from);
	if (!r1.isAbsolute) throw new ErrorWithCode(`必须是绝对路径: ${from}`, ErrorWithCode.CODE.USAGE);
	const r2 = analyzePath(to);
	if (!r2.isAbsolute) throw new ErrorWithCode(`必须是绝对路径: ${to}`, ErrorWithCode.CODE.USAGE);

	if (r1.kind !== r2.kind) throw new ErrorWithCode(`路径类型不一致: ${PathKind[r1.kind]} vs ${PathKind[r2.kind]}`, ErrorWithCode.CODE.USAGE);

	if (r1.prefix !== r2.prefix) return to; // 跨卷

	const p1arr = r1.path.split(r1.sep);
	const p2arr = r2.path.split(r2.sep);

	// find same prefix
	let i = 0;
	while (i < p1arr.length && i < p2arr.length && p1arr[i] === p2arr[i]) i++;

	// remove same prefix
	p1arr.splice(0, i);
	p2arr.splice(0, i);

	// add ..
	const p1 = p1arr.length > 0 ? `${p1arr.map(() => '..').join('/')}/` : '';
	const p2 = p2arr.join('/');

	return p1 + p2;
}
