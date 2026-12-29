import process from 'node:process';

process.setSourceMapsEnabled(true);

const { default: handler } = await import('../dist/handler.js');

export default handler;
