import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import electronPath from 'electron';

const server = await createServer({ configFile: 'vite.config.mjs' });
await server.listen();
const info = server.config.logger.info;
const url = server.resolvedUrls?.local?.[0] || 'http://127.0.0.1:5173/';
info(`\n  CharacterCenter 渲染进程已启动: ${url}`);

// 某些基于 Electron 的 IDE 终端会注入 ELECTRON_RUN_AS_NODE，导致 Electron 以纯 Node 模式运行
const cleanEnv = { ...process.env };
delete cleanEnv.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, ['.', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...cleanEnv, VITE_DEV_SERVER_URL: url }
});

child.on('close', async () => {
  await server.close();
  process.exit(0);
});
