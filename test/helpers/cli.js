const {spawn} = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const entry = path.join(__dirname, '../../src/index.js');

/**
 * Run the real command in an empty directory, which is also its home,
 * so the developer's own ~/tw-eth-cli-config.js is never read.
 */
exports.run = function (args, config) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'tw-eth-cli-'));
    if (config) {
        fs.writeFileSync(path.join(cwd, 'config.js'), `module.exports = ${JSON.stringify(config)};`);
        args = [...args, '--config', 'config.js'];
    }
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [entry, ...args], {
            cwd,
            env: {...process.env, HOME: cwd, USERPROFILE: cwd}
        });
        let output = '';
        child.stdout.on('data', data => output += data);
        child.stderr.on('data', data => output += data);
        child.on('error', reject);
        child.on('close', code => {
            fs.rmSync(cwd, {recursive: true, force: true});
            resolve({code, output});
        });
    });
};
