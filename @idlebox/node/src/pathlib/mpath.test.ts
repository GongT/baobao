import { describe, expect, it } from 'vitest';
import { path } from './mpath.js';

describe('路径处理: posix', () => {
	it('should normalize slashes', () => {
		expect(path.posix.normalizeSlash('foo//bar/')).toBe('foo/bar/');
		expect(path.posix.normalizeSlash('foo//bar')).toBe('foo/bar');
		expect(path.posix.normalizeSlash('foo/////bar')).toBe('foo/bar');
		expect(path.posix.normalizeSlash('/')).toBe('/');
		expect(path.posix.normalizeSlash('\\')).toBe('\\'); // posix下反斜杠不是路径分隔符，不能被替换
	});

	it('should correctly handle errors', () => {
		expect(() => path.posix.normalizeSlash('')).toThrow();
	});

	it('should identify root paths', () => {
		expect(path.posix.isRoot('/')).toBe(true);
		expect(path.posix.isRoot('/foo/..')).toBe(false);
		expect(path.posix.isRoot('/foo')).toBe(false);
		expect(path.posix.isRoot('\\')).toBe(false);
	});

	it('should identify absolute paths', () => {
		expect(path.posix.isAbsolute('//foo')).toBe(true);
		expect(path.posix.isAbsolute('/foo/..')).toBe(true);
		expect(path.posix.isAbsolute('foo')).toBe(false);
	});

	it('should get the root of a path', () => {
		expect(path.posix.rootOf('/foo')).toBe('/');
		expect(path.posix.rootOf('/')).toBe('/');
	});

	it('should get the dirname of a path', () => {
		expect(path.posix.dirname('/foo/bar/')).toBe('/foo');
		expect(path.posix.dirname('/foo/bar/baz')).toBe('/foo/bar');
		expect(path.posix.dirname('/foo///')).toBe('/');
		expect(path.posix.dirname('///foo///bar///')).toBe('/foo');
		expect(path.posix.dirname('///')).toBe('/');
	});

	it('should compares relation', () => {
		for (const a of ['', '/']) {
			const aa = `/a/b/c${a}`;
			for (const b of ['', '/']) {
				expect(path.posix.contains(aa, `/a/b/c${b}`)).toBe(true);
				expect(path.posix.contains(aa, `/a/b/c/d${b}`)).toBe(true);
				expect(path.posix.contains(aa, `/a/b${b}`)).toBe(false);
			}
		}

		expect(path.posix.contains('/', '/a/b')).toBe(true);
		expect(path.posix.contains('/a', '/a/b/../../c')).toBe(false);
	});
});

describe('路径处理: win32', () => {
	it('should normalize slashes', () => {
		expect(path.win32.normalizeSlash('foo\\\\bar\\')).toBe('foo/bar/');
		expect(path.win32.normalizeSlash('foo\\\\\\/\\\\bar')).toBe('foo/bar');
		expect(path.win32.normalizeSlash('\\')).toBe('/');
	});

	it('should correctly handle errors', () => {
		expect(() => path.win32.normalizeSlash('')).toThrow();
	});

	it('should split paths', () => {
		expect(path.win32.split('C:/Windows/System32/cmd.exe')).toEqual({
			root: '//?/C:/',
			path: 'Windows/System32/cmd.exe',
		});
		expect(path.win32.split('C:/')).toEqual({
			root: '//?/C:/',
			path: '',
		});
		expect(path.win32.split('\\\\server/share')).toEqual({
			root: '//?/UNC/server/share/',
			path: '',
		});
		expect(path.win32.split('\\\\server/share/folder')).toEqual({
			root: '//?/UNC/server/share/',
			path: 'folder',
		});
		// 如果传入了namespace是 . 出来的也是 .
		expect(path.win32.split('//./c:/windows/system32')).toEqual({
			root: '//./c:/',
			path: 'windows/system32',
		});
	});

	it('should identify root paths', () => {
		expect(path.win32.isRoot('C:///')).toBe(true);
		expect(path.win32.isRoot('C:')).toBe(false);
		expect(path.win32.isRoot('C:/Windows')).toBe(false);
	});

	it('should identify UNC root paths', () => {
		expect(path.win32.isRoot('\\\\server/share')).toBe(true);
		expect(path.win32.isRoot('//server')).toBe(false);
		expect(path.win32.isRoot('//server/share/folder')).toBe(false);
	});

	it('should identify Unified root paths', () => {
		expect(path.win32.isRoot('\\\\.\\C:\\')).toBe(true);
		expect(path.win32.isRoot('C:\\')).toBe(true);
		expect(path.win32.isRoot('C:')).toBe(false);
		expect(path.win32.isRoot('//?/C:')).toBe(false);
		expect(path.win32.isRoot('\\\\?\\C:\\Windows')).toBe(false);

		expect(path.win32.isRoot('\\\\.\\Volume{12345678-1234-1234-1234-1234567890ab}\\')).toBe(true);
		expect(path.win32.isRoot('\\\\?\\Volume{12345678-1234-1234-1234-1234567890ab}')).toBe(false);

		expect(path.win32.isRoot('\\\\.\\unc\\server\\share\\')).toBe(true);
		expect(path.win32.isRoot('\\\\?\\UNC\\server\\share')).toBe(true);
		expect(path.win32.isRoot('\\\\?\\UNC\\server\\share\\folder')).toBe(false);
	});

	it('should identify absolute paths', () => {
		expect(path.win32.isAbsolute('C:/Windows')).toBe(true);
		expect(path.win32.isAbsolute('C:')).toBe(false);
		expect(path.win32.isAbsolute('//server/share')).toBe(true);
		expect(path.win32.isAbsolute('//server/share/yyy')).toBe(true);
		expect(path.win32.isAbsolute('Windows')).toBe(false);
		expect(path.win32.isAbsolute('/')).toBe(false);

		expect(path.win32.assertAbsolute('C:/Windows')).toBe('//?/C:/Windows');
	});

	it('should get the root of a path', () => {
		expect(path.win32.rootOf('C:/Windows')).toBe('//?/C:/');
		expect(path.win32.rootOf('//server/share/path/to/file')).toBe('//?/UNC/server/share/');
	});

	it('should get the dirname of a path', () => {
		expect(path.win32.dirname('C:/Windows/System32')).toBe('//?/C:/Windows/');
		expect(path.win32.dirname('C:/Windows')).toBe('//?/C:/');
		expect(path.win32.dirname('C:/')).toBe('//?/C:/');
		expect(path.win32.dirname('//server/share/folder/file.txt')).toBe('//?/UNC/server/share/folder/');
		expect(path.win32.dirname('//server/share/folder/')).toBe('//?/UNC/server/share/');
		expect(path.win32.dirname('//server/share')).toBe('//?/UNC/server/share/');
	});

	it('should compares relation', () => {
		for (const a of ['', '/']) {
			const aa = `c:/a/b/c${a}`;
			for (const b of ['', '/']) {
				expect(path.win32.contains(aa, `c:/a/b/c${b}`)).toBe(true);
				expect(path.win32.contains(aa, `c:/a/b/c/d${b}`)).toBe(true);
				expect(path.win32.contains(aa, `c:/a/b${b}`)).toBe(false);
			}
		}
		expect(path.win32.contains('c:/', 'c:/a/b')).toBe(true);
		expect(path.win32.contains('c:/a', 'c:/a/b/../../c')).toBe(false); // 后者实际是 c:/c
	});
});
