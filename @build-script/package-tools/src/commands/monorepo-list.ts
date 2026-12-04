import { createWorkspace, type IPackageInfo } from '@build-script/monorepo-lib';
import { app, ArgumentError, argv, CommandDefine, logger } from '@idlebox/cli';
import { SimpleDependencyBuilder } from '@idlebox/dependency-graph';
import asserts from 'node:assert/strict';

export class Command extends CommandDefine {
	protected override readonly _usage = ``;
	protected override readonly _description = '列出所有项目目录';
	protected override readonly _help = '';
	protected override readonly _arguments = {
		'--has-name': { flag: true, description: '跳过没有 name 的包' },
		'--has-version': { flag: true, description: '跳过没有 version 的包' },
		'--no-private': { flag: true, description: '跳过 private=true 的包' },
		'--output': { flag: false, description: '输出类型，可设为json（同时使--verbose和--relative无效）' },
		'--relative': { flag: true, description: '输出相对路径（相对于monorepo根目录）' },
		'--sort': { flag: false, description: '按依赖顺序排序: alphabet | build' },
	};
}

export async function main() {
	const repo = await createWorkspace();
	const _list = await repo.listPackages();

	const isRelative = argv.flag(['--relative']) > 0;
	const sortList = argv.single(['--sort']) ?? 'alphabet';
	const output = argv.single(['--output']);
	if (output && output !== 'json') {
		throw new ArgumentError.UnexpectedChoice(argv.getToken(output), ['json']);
	}

	const hasName = argv.flag(['--has-name']) > 0;
	const hasVersion = argv.flag(['--has-version']) > 0;
	const noPrivate = argv.flag(['--no-private']) > 0;
	const un = argv.unused();
	if (un.length > 0) {
		throw new ArgumentError.Redundant(argv.getToken(un[0]));
	}

	const list = _list.filter((e) => {
		if (hasName && !e.packageJson.name) return false;
		if (hasVersion && !e.packageJson.version) return false;
		if (noPrivate && e.packageJson.private) return false;
		return true;
	});

	let sorted: IPackageInfo[] = [];
	if (!sortList || sortList === 'a' || sortList === 'alpha' || sortList === 'alphabet') {
		sorted = list;
	} else if (sortList === 'b' || sortList === 'build') {
		sorted = dependency_sort(list);
	} else {
		console.error(new ArgumentError.UnexpectedChoice(argv.getToken('--order'), ['(a)lphabet', '(b)uild']));
		throw new ArgumentError.UnexpectedChoice(argv.getToken('--order'), ['(a)lphabet', '(b)uild']);
	}

	if (output === 'json') {
		console.log(
			JSON.stringify(
				sorted.map((e) => {
					const { packageJson: _, ...extras } = e;
					return extras;
				}),
			),
		);
		return;
	}

	for (const item of sorted) {
		if (app.verbose) {
			console.log('name: %s', item.name);
			console.log('path: %s', item.absolute);
			console.log('relative: %s', item.relative);
			console.log('dependOn: %s', item.dependencies.join(', '));
			console.log('');
		} else if (isRelative) {
			console.log(item.relative);
		} else {
			console.log(item.absolute);
		}
	}
}

function dependency_sort(list: readonly IPackageInfo[]): IPackageInfo[] {
	const mapBack = new Map<string, IPackageInfo>();
	function convert(pkg: IPackageInfo) {
		const r = {
			name: pkg.name,
			dependencies: pkg.dependencies,
			data: undefined,
		} as const;

		mapBack.set(pkg.name, pkg);
		return r;
	}

	const graph = SimpleDependencyBuilder.from<void>(list.map(convert), logger);
	return graph.overallOrder.map((name) => {
		const r = mapBack.get(name);
		asserts.ok(r, `出现异常: 找不到包: ${name}`);
		return r;
	});
}
