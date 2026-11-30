import { prettyFormatError } from './pretty.nodejs.js';

function final() {
	console.log(prettyFormatError(new Error('Test error')));
}

setTimeout(() => {
	final();
}, 10);
