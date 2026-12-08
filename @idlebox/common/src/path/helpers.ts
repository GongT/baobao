import { SoftwareDefectError } from '@idlebox/errors';
import { isBuildMode, isProductionMode } from '../platform/compile.js';

/**
 * 删除数组中的元素，如果有多个相同元素，则报错
 * @internal
 */
export function removeArrayItem<T>(array: T[], item: T) {
	const idx = array.indexOf(item);
	if (idx === -1) return false;

	if (isBuildMode && isProductionMode) {
		const lx = array.lastIndexOf(item);
		if (lx !== idx) {
			throw new SoftwareDefectError(`数组中存在多个相同元素: ${item}`);
		}
	}

	array.splice(idx, 1);
	return true;
}
