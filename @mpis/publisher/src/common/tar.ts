import { extract, gzip } from 'tar';

export async function decompressTarGz(sourceTgz: string, outDir: string, strip = 1): Promise<void> {
	await extract({ codecs: [gzip], file: sourceTgz, cwd: outDir, strip });
}
