const escape = RegExp.escape;

const group = {
	domain: 'domain',
	share: 'share',
	device: 'device',
	letter: 'letter',
} as const;

const digit = '[0-9a-fA-F]';
const NUM = `[0-9]+`;
const letter = '[A-Za-z]';
const s_str = escape('\\/');
const s = `[${s_str}]`;
const ss = un_cap(or(escape('\\\\'), escape('//')));
const notSlashSeq = `[^${s_str}]+`;
const dos = '[.?]';
const dos_ns = [ss, dos, s];
const dos_dev = or(...[`AUX`, `CON`, `CONIN\\$`, `CONOUT\\$`, `NUL`, `PRN`].map(icase), `${icase('LPT|COM')}${NUM}`);

// ---- server\share...
// 网络路径 (例如 \\server\share)
const host_share = [g('domain', notSlashSeq), s, g('share', notSlashSeq)];

// ---- DOS设备
const winDrive = [g('letter', letter), ':']; // c:

// ---- 卷
const winObjVol = [icase('Volume'), '{', digit, '{8}', '-', digit, '{4}', '-', digit, '{4}', '-', digit, '{4}', '-', digit, '{12}', '}'];
const winObjHddPart = [icase('Harddisk'), NUM, icase('Partition'), NUM];
const winObjHddVol = [icase('HarddiskVolume'), NUM];

type Part = string | Array<Part>;
type Export = {
	name: string;
	components: ReadonlyArray<Part>;
	comment: string | ReadonlyArray<string>;
};
const exports: ReadonlyArray<Export> = [
	{
		name: 'winDoubleSlashesRegex',
		components: ['^', ss],
		comment: '普通卷名 (例如 C:)',
	},
	{
		name: 'winDriveRegex',
		components: ['^', winDrive],
		comment: '普通卷名 (例如 C:)',
	},
	{
		name: 'uncRegex',
		components: ['^', ss, host_share],
		comment: 'UNC 网络路径 (例如 //server/share)',
	},
	{
		name: 'winDeviceRegex',
		components: ['^', dos_ns, g('device', notSlashSeq)],
		comment: 'DOS设备 (例如 //./C:、//./UNC、//./Volume{...} 等等)，设备后面一定有个斜杠',
	},
	{
		name: 'winDeviceVolumeRegex',
		components: ['^', dos_ns, or(winDrive, winObjVol, winObjHddPart, winObjHddVol), s],
		comment: ['windows设备中的主要卷类型，例如:', ' - //./Volume{...}/', ' - //./C:/'],
	},
	{
		name: 'winDeviceUNCRegex',
		components: ['^', dos_ns, icase('UNC'), s, host_share],
		comment: '通过DOS设备访问的UNC路径，例如 //./UNC/server/share',
	},
	{
		name: 'winDeviceSpecialRegex',
		components: ['^', dos_ns, g('device', dos_dev)],
		comment: '通过DOS设备访问的特殊设备，例如 //./NUL、//./CON 等等',
	},
];

export function generate() {
	const builder: string[] = [];

	for (const info of exports) {
		builder.push('/**');
		if (Array.isArray(info.comment)) {
			for (const line of info.comment) {
				builder.push(` * ${line}`);
			}
		} else {
			builder.push(` * ${info.comment}`);
		}
		builder.push(` * @private
 */
export const ${info.name} = /${join(...info.components)}/;
`);
	}

	return builder.join('\n');
}

if (process.env.NATIVE_EXECUTER === 'generate') {
	process.stdout.write(generate());
}

function join(...components: Array<Part>): string {
	return components
		.map((c) => {
			if (Array.isArray(c)) {
				return join(...c);
			} else {
				return c;
			}
		})
		.join('');
}

function g(name: keyof typeof group, ...parts: Part[]): Part {
	return [`(?<${group[name]}>`, ...parts, `)`];
}

function or(...parts: Part[]): Part {
	const r: Part = [];
	for (let index = 0; index < parts.length - 1; index++) {
		r.push(parts[index], '|');
	}
	const last = parts.at(-1);
	if (last) {
		r.push(last);
	}
	return r;
}

function un_cap(...parts: Part[]): Part {
	return ['(?:', ...parts, ')'];
}

function icase(str: string) {
	let r = '';
	for (const c of str) {
		const l = c.toLowerCase();
		const u = c.toUpperCase();
		if (l === u) {
			r += c;
		} else {
			r += `[${l}${u}]`;
		}
	}
	return r;
}
