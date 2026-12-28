// Every test with every sample: all seeds, places and minutes. `npm test` tries a part of them. Takes several minutes.
import { spawn } from 'node:child_process'
spawn('npm', ['test'], { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, TEST_ALL: '1' } }).on('close', (code) => { process.exitCode = code ?? 1 })
