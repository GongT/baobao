import { winDeviceRegex, winDoubleSlashesRegex, winDriveRegex } from '#path-regexp';

/**
 * @see https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats#path-normalization
 * #### Identify the path
 * > - They are device paths; that is, they begin with two separators and a question mark or period (\\? or \\.).
 * > - They are UNC paths; that is, they begin with two separators without a question mark or period.
 * > - They are fully qualified DOS paths; that is, they begin with a drive letter, a volume separator, and a component separator (C:\).
 * > - They designate a legacy device (CON, LPT1).
 * > - They are relative to the root of the current drive; that is, they begin with a single component separator (\).
 * > - They are relative to the current directory of a specified drive; that is, they begin with a drive letter, a volume separator, and no component separator (C:).
 * > - They are relative to the current directory; that is, they begin with anything else (temp\testfile.txt).
 * @private
 */
export function analyzePathWin32(path: string) {
	if (winDeviceRegex.test(path)) {
		return Win32PathKind.DevicePath;
	}
	if (winDoubleSlashesRegex.test(path)) {
		return Win32PathKind.UNCPath;
	}
	if (winDriveRegex.test(path)) {
		const tc = path.charAt(2);
		if (tc === '\\' || tc === '/') {
			// c:\xxx
			return Win32PathKind.DOSPath;
		} else {
			// c:xxx
			return Win32PathKind.DriveRelativePath;
		}
	}
	const fc = path.charAt(0);
	if (fc === '/' || fc === '\\') {
		return Win32PathKind.RootRelativePath;
	}

	return Win32PathKind.CurrentRelativePath;
}

export enum Win32PathKind {
	/**
	 * DOS设备路径，开始于 \\. \\?
	 * 例如 \\.\C:\path 或 \\?\Volume{...}\path
	 */
	DevicePath,
	/**
	 * 网络路径，例如 \\server\share\path
	 */
	UNCPath,
	/**
	 * 绝对路径，例如 C:\path\to\file
	 */
	DOSPath,
	// LegacyDevice, - 不做支持
	/**
	 * 驱动器相对路径，例如 \relative\path
	 */
	RootRelativePath,
	/**
	 * 驱动器本地目录相对路径，例如 C:relative\path
	 */
	DriveRelativePath,
	/**
	 * 当前目录相对路径，例如 relative\path
	 */
	CurrentRelativePath,
}
