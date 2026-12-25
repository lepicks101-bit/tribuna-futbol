import {writeFile} from 'node:fs/promises';
const url=new URL(process.env.WORKER_URL);
if(url.protocol!=='https:'||!url.hostname.endsWith('.workers.dev'))throw Error('URL de Worker no válida.');
await writeFile(new URL('../site/config.js',import.meta.url),`window.TRIBUNA_API_URL = ${JSON.stringify(url.origin)};\n`);
