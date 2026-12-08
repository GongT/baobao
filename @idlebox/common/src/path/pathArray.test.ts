import { describe, expect, it } from 'vitest';
import { PathArrayPosix, PathArrayWin32 } from './pathArray.js';

describe('path/array', () => {
	describe('posix', () => {
		it('normalize', () => {
			const arr = new PathArrayPosix();
			expect(arr.normalize('a/b/c')).toBe('a/b/c');
			expect(arr.normalize('a\\b\\c')).toBe('a\\b\\c');
		});

		it('add', () => {
			const arr = new PathArrayPosix();
			expect(arr.add('/mnt/a'), '普通追加').toBe(true);
			expect(arr.toString()).toBe('/mnt/a');

			expect(arr.add('/mnt/a'), '再次添加').toBe(false);
			expect(arr.toString(), '不重复添加').toBe('/mnt/a');

			expect(arr.add('/mnt/A'), '再次添加').toBe(true);
			expect(arr.toString(), '大小写敏感').toBe('/mnt/a:/mnt/A');

			expect(arr.add('/mnt/b'), '追加第二项').toBe(true);
			expect(arr.toString()).toBe('/mnt/a:/mnt/A:/mnt/b');

			expect(arr.add('/mnt/b', true), '前方插入但已有').toBe(false);
			expect(arr.toString(), '无操作').toBe('/mnt/a:/mnt/A:/mnt/b');

			expect(arr.add('/mnt/b', true, true), '强制前方插入').toBe(false);
			expect(arr.toString(), '强制添加').toBe('/mnt/b:/mnt/a:/mnt/A');

			expect(arr.add('/mnt/b'), '重复追加').toBe(false);
			expect(arr.toString()).toBe('/mnt/b:/mnt/a:/mnt/A');
		});

		it('delete', () => {
			const arr = new PathArrayPosix(['/mnt/a', '/mnt/b']);
			expect(arr.delete('/mnt/a'), '删除已有').toBe(true);
			expect(arr.toString()).toBe('/mnt/b');
			expect(arr.has('/mnt/a')).toBe(false);
			expect(arr.has('/mnt/b')).toBe(true);

			arr.clear();
			expect(arr.size).toBe(0);
		});

		it('multiple', () => {
			const arr = new PathArrayPosix(['/mnt/a']);
			expect(arr.add('/mnt/b:/mnt/c'), '添加多个').toBe(true);
			expect(arr.toString()).toBe('/mnt/a:/mnt/b:/mnt/c');

			expect(arr.add('/mnt/x:/mnt/y', true), '前方插入多个').toBe(true);
			expect(arr.toString()).toBe('/mnt/x:/mnt/y:/mnt/a:/mnt/b:/mnt/c');

			expect(arr.add('/mnt/b:/mnt/z', true), '部分已有').toBe(true);
			expect(arr.toString()).toBe('/mnt/z:/mnt/x:/mnt/y:/mnt/a:/mnt/b:/mnt/c');
		});
	});

	describe('win32', () => {
		it('normalize', () => {
			const arr = new PathArrayWin32();
			expect(arr.normalize('C:\\Windows')).toBe('C:\\Windows');
			expect(arr.normalize('C:/Windows')).toBe('C:\\Windows');
		});

		it('add', () => {
			const arr = new PathArrayWin32();
			expect(arr.add('C:\\Users'), '普通追加').toBe(true);
			expect(arr.toString()).toBe('C:\\Users');

			expect(arr.add('c:\\users'), '再次添加但大小写不同').toBe(false);
			expect(arr.toString(), '不区分大小写').toBe('c:\\users');

			expect(arr.add('C:\\Windows'), '追加第二项').toBe(true);
			expect(arr.toString()).toBe('c:\\users;C:\\Windows');

			expect(arr.add('C:\\Windows', true), '前方插入但已有').toBe(false);
			expect(arr.toString(), '无操作').toBe('c:\\users;C:\\Windows');

			expect(arr.add('C:\\Windows', true, true), '强制前方插入').toBe(false);
			expect(arr.toString(), '强制添加').toBe('C:\\Windows;c:\\users');

			expect(arr.add('c:\\windows'), '重复追加大小写不同').toBe(false);
			expect(arr.toString()).toBe('c:\\windows;c:\\users');

			expect(arr.add('c:\\Program Files (x86)\\'), '去除结尾斜杠').toBe(true);
			expect(arr.toString()).toBe('c:\\windows;c:\\users;c:\\Program Files (x86)');
		});

		it('delete', () => {
			const arr = new PathArrayWin32(['C:\\Users', 'C:\\Windows']);
			expect(arr.delete('c:/USERS'), '删除已有').toBe(true);
			expect(arr.toString()).toBe('C:\\Windows');
			expect(arr.has('C:\\Users')).toBe(false);
			expect(arr.has('C:\\Windows')).toBe(true);

			arr.clear();
			expect(arr.size).toBe(0);
		});

		it('multiple', () => {
			const arr = new PathArrayWin32(['D:']);
			expect(arr.add('C:\\Users;C:\\Windows'), '添加多个').toBe(true);
			expect(arr.toString()).toBe('D:;C:\\Users;C:\\Windows');

			expect(arr.add('x:\\;y:\\', true), '前方插入多个').toBe(true);
			expect(arr.toString()).toBe('x:;y:;D:;C:\\Users;C:\\Windows');

			expect(arr.add('c:\\windows;z:\\', true), '部分已有').toBe(true);
			expect(arr.toString()).toBe('z:;x:;y:;D:;C:\\Users;c:\\windows');
		});
	});
});
