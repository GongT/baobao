const isAbsoluteReg = /^\/|^\\|^[a-z]:[\\/]|^[^:]{1,10}:\/\//i;
/**
 * return true if a path is absolute:
 *   - /xxxx
 *   - \xxxx
 *   - c:/
 *   - c:\
 *   - http://
 * @deprecated 等待重写
 */
export function isAbsolute(path: string) {
	return isAbsoluteReg.test(path);
}
