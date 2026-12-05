const isAbsoluteReg = /^\/|^\\|^[a-z]:[\\/]|^[^:]{1,10}:\/\//i;
/**
 * return true if a path is absolute:
 *   - /xxxx
 *   - \xxxx
 *   - c:/
 *   - c:\
 *   - http://
 * @deprecated 改用 path 对象
 */
export function isAbsolute(path: string) {
	return isAbsoluteReg.test(path);
}
