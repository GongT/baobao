import { describe, expect, it, vi } from 'vitest';
import { analyzePath, analyzePathNative, PathKind, type IPathDesc } from './analyze.js';

const test = vi.defineHelper((path: string, isWin: boolean, expected: Partial<IPathDesc>) => {
	const r = analyzePath(path, isWin);
	if (isWin) {
		Object.assign(expected, { sep: '\\' });
	} else if (isWin === false) {
		Object.assign(expected, { sep: '/' });
	}
	expect(r, `analyzePath("${path}", ${isWin})`).toMatchObject(expected);
	return r;
});

const testn = vi.defineHelper((path: string, isWin: boolean, expected: Partial<IPathDesc>) => {
	const r = analyzePathNative(path, isWin);
	if (isWin) {
		Object.assign(expected, { sep: '\\' });
	} else if (isWin === false) {
		Object.assign(expected, { sep: '/' });
	}
	expect(r, `analyzePath("${path}", ${isWin})`).toMatchObject(expected);
	return r;
});

describe('path/analyze', () => {
	it('处理windows路径', () => {
		test('C:\\Users\\user\\Documents', true, {
			kind: PathKind.win,
			isAbsolute: true,
			prefix: '\\\\.\\C:',
			path: '\\Users\\user\\Documents',
		});

		const r = test('C:/Users\\user\\\\Documents', true, {
			kind: PathKind.win,
			isAbsolute: true,
			prefix: '\\\\.\\C:',
			path: '\\Users\\user\\Documents',
		});
		expect(r.toWin32()).toBe('\\\\.\\C:\\Users\\user\\Documents');

		test('C:/Users/user/Documents', true, {
			kind: PathKind.win,
			isAbsolute: true,
			prefix: '\\\\.\\C:',
			path: '\\Users\\user\\Documents',
		});

		test('C:wd-file.txt', true, {
			kind: PathKind.win,
			isAbsolute: false,
			prefix: 'C:',
			path: '.\\wd-file.txt',
		});

		test('\\path\\to\\file', true, {
			kind: PathKind.unix,
			isAbsolute: false,
			prefix: '',
			path: '\\path\\to\\file',
		});

		test('//server/share/path', true, {
			kind: PathKind.cifs,
			isAbsolute: true,
			prefix: '\\\\.\\UNC\\server\\share',
			path: '\\path',
		});
		test('//./unc/server/share/path', true, {
			kind: PathKind.device,
			isAbsolute: true,
			prefix: '\\\\.\\UNC',
			path: '\\server\\share\\path',
		});
		test('//./cOn', true, {
			kind: PathKind.device,
			isAbsolute: true,
			prefix: '\\\\.\\CON',
			path: '',
		});
	});

	it('处理unix路径', () => {
		test('/path/to/file', false, {
			kind: PathKind.unix,
			isAbsolute: true,
			prefix: '',
			path: '/path/to/file',
		});
	});
});

describe('path/analyze/native', () => {
	it('处理linux路径', () => {
		testn('C:\\Users\\user\\Documents', false, {
			kind: PathKind.unix,
			isAbsolute: false,
			prefix: '',
			path: './C:\\Users\\user\\Documents',
		});

		testn('/path/to/file', false, {
			kind: PathKind.unix,
			isAbsolute: true,
			prefix: '',
			path: '/path/to/file',
		});

		testn('C:file', false, {
			kind: PathKind.unix,
			isAbsolute: false,
			prefix: '',
			path: './C:file',
		});
	});
});
