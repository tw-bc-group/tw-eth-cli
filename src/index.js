#!/usr/bin/env node
const fs = require('fs');
const program = require('commander');
const transferUtil = require('./transfer');
const transferEthUtil = require('./transferEth');
const callContractUtil = require('./callContract');
const callWeb3Utils = require('./callWeb3Utils');
const decodeUtil = require('./decodeTxRaw');
const txUtil = require('./getTransaction');
const inspect = require('./inspects');
const signUtil = require('./signData');
const {connect, closeAll} = require('./client');
const {mergeOptions, resolvePath} = require('./params');

const version = require('../package.json').version;

program.version(`eth cli ${version}`);

program
    .command('transfer')
    .option('-c, --contract <type>', 'contract address')
    .option('-f, --from <type>', 'from address')
    .option('-p, --pk <type>', 'from address private key')
    .option('-t, --to <type>', 'to address')
    .option('-a, --abi <type>', 'abi')
    .option('-m, --money <type>', 'money')
    .option('--config <type>', 'config')
    .description('transfer token with PK')
    .action(transfer);

program
    .command('transferEth')
    .option('-f, --from <type>', 'from address')
    .option('-p, --pk <type>', 'from address private key')
    .option('-t, --to <type>', 'to address')
    .option('-m, --money <type>', 'money')
    .option('--config <type>', 'config')
    .description('transfer eth')
    .action(transferEth);

program
    .command('callContract')
    .option('-f, --from <address>', 'from address')
    .option('-m, --method <method>', 'contract method name')
    .option('-p, --parameters <parameters>', 'comma separated parameters', commaSeparatedList)
    .option('-c, --contract <address>', 'contract address')
    .option('-k, --pk <private-key>', 'from address private key')
    .option('-a, --abi <json>', 'abi')
    .option('--config <config>', 'config file path')
    .description('call contract')
    .action(callContract);

program
    .command('signRawTx')
    .option('-f, --from <address>', 'from address')
    .option('-m, --method <method>', 'contract method name')
    .option('-p, --parameters <parameters>', 'comma separated parameters', commaSeparatedList)
    .option('-c, --contract <address>', 'contract address')
    .option('-k, --pk <private-key>', 'from address private key')
    .option('-a, --abi <json>', 'abi')
    .option('--config <config>', 'config file path')
    .description('sign and return tx')
    .action(signRawTx);

program
    .command('callContractReturnValue')
    .option('-f, --from <string>', 'from address')
    .option('-m, --method <string>', 'contract method name')
    .option('-p, --parameters <parameters>', 'comma separated parameters', commaSeparatedList)
    .option('-c, --contract <address>', 'contract address')
    .option('-a, --abi <json>', 'abi')
    .option('--config <string>', 'config file path')
    .description('call contract to get return value')
    .action(callContractReturnValue);

function commaSeparatedList(value, dummyPrevious) {
    return value.split(',');
}

program
    .command('transferWithPassword')
    .option('-c, --contract <string>', 'contract address')
    .option('-f, --from <string>', 'from address')
    .option('-t, --to <string>', 'to address')
    .option('-a, --abi <string>', 'abi')
    .option('-m, --money <number>', 'money')
    .option('-p, --password <password>', 'password')
    .option('--config <string>', 'config')
    .description('transfer token by personal account')
    .action(transferWithPassword);


program
    .command('transferEthWithPassword')
    .option('-f, --from <string>', 'from address')
    .option('-t, --to <string>', 'to address')
    .option('-m, --money <number>', 'money')
    .option('-p, --password <password>', 'password')
    .option('--config <string>', 'config')
    .description('transfer eth by personal account')
    .action(transferEthWithPassword);


program
    .command('decode')
    .option('-r, --raw <string>', 'raw transaction')
    .option('-a, --abi <string>', 'abi')
    .option('--config <string>', 'config')
    .description('decode raw transaction')
    .action(decode);

program
    .command('getTx')
    .option('-h, --hash <string>', 'transaction hash')
    .option('-a, --abi <string>', 'abi')
    .option('--config <string>', 'config')
    .description('get transaction, decode data with abi')
    .action(getTx);

program
    .command('getBlockTxs')
    .option('-s, --start <string>', 'start block number')
    .option('-e, --end <string>', 'end block number')
    .option('-f, --filter-address <string>', 'filter address')
    .option('-a, --abi <string>', 'abi')
    .option('--config <string>', 'config')
    .description('get block transactions, decode data with abi')
    .action(getBlockTxs);

program
    .command('pool')
    .option('-c, --cmd <string>', 'content | inspect | status')
    .option('-u, --url <string>', 'url of the node')
    .option('--config <string>', 'config url')
    .description('get transaction pool')
    .action(txPool);

program
    .command('recoverTx')
    .option('-r, --raw <string>', 'raw transaction')
    .option('--config <string>', 'config url')
    .description('recover transaction, return address')
    .action(recoverTx);

program
    .command('balanceOf')
    .option('-f, --from-address <string>', 'from address')
    .option('-c, --contract-address <string>', 'contract address')
    .option('-a, --abi <string>', 'abi')
    .option('--config <string>', 'config url')
    .description('balance of address')
    .action(balanceOf);

program
    .command('inspect')
    .option('-k, --privateKey <string>', 'private key')
    .description('derive private key to public key with address')
    .action(privateKeyToPublicKey);

program
    .command('keystore')
    .option('-f, --file <string>', 'file')
    .option('-p, --password <password>', 'password', "")
    .description('read keystore')
    .action(importKeyStore);

program
    .command('utils')
    .option('-m, --method <method>', 'web3-utils method name')
    .option('-p, --parameters <parameters>', 'comma separated parameters', commaSeparatedList)
    .description('call web3-utils')
    .action(callWeb3);

program
    .command('sign')
    .option('-m, --message <message>', 'message')
    .option('-k, --privateKey <private-key>', 'private-key')
    .option('--config <string>', 'config url')
    .description('sign message')
    .action(callWeb3Sign);

program
    .command('recover')
    .option('-m, --message <message>', 'message')
    .option('-s, --signature <signature>', 'signature')
    .description('recover address from message and signature')
    .action(callWeb3Recover);

const NODE = ['url', 'gasPrice', 'gasLimit'];
const CONTRACT_CALL = [...NODE, 'contractAddress', 'fromAddress', 'fromAddressPK', 'method', 'abi'];

program.parseAsync(process.argv).catch(e => {
    console.error(`Error: ${e.message}`);
    process.exitCode = 1;
}).finally(closeAll);

function readConfig(configName = "~/tw-eth-cli-config.js") {
    let config = {};
    const filePath = resolvePath(configName);
    console.log(`config path: ${filePath}`);
    if (fs.existsSync(filePath)) {
        console.log(`config path exist`);
        config = require(filePath);
    }
    return config;
}

/**
 * Read the named parameters from the command line, or else from the config file.
 */
function readParams(cmdObj, names) {
    return mergeOptions(cmdObj.opts(), readConfig(cmdObj.config), names);
}

async function callWeb3Recover(cmdObj) {
    const {message} = readParams(cmdObj, ['message']);
    const {signature} = cmdObj;

    console.log("\n--------------callWeb3Recover--------------\n");
    console.log(`callWeb3Recover command called - signature: ${signature}, message: ${message}\n`);
    await signUtil.recover({signature, message});
}

async function callWeb3Sign(cmdObj) {
    const {message, privateKey} = readParams(cmdObj, ['message', 'privateKey']);

    console.log("\n--------------callWeb3Sign--------------\n");
    console.log(`callWeb3Sign command called - message: ${message}\n`);
    await signUtil.sign({privateKey, message});
}

async function importKeyStore(cmdObj) {
    const {file, password} = cmdObj;
    if (!file) {
        throw new Error('keystore file is required, set it with -f <key.json>');
    }
    const filePath = resolvePath(file);
    console.log(`importKeyStore path: ${filePath}`);
    const {Wallet} = require('ethers');
    const {address, privateKey, signingKey} = Wallet.fromEncryptedJsonSync(fs.readFileSync(filePath, 'utf8'), password);
    const {publicKey, compressedPublicKey} = signingKey;
    console.log(`wallet：${JSON.stringify({address, privateKey, publicKey, compressedPublicKey})}`);
}

async function balanceOf(cmdObj) {
    const {url, fromAddress, contractAddress, abi} = readParams(cmdObj, ['url', 'fromAddress', 'contractAddress', 'abi']);

    console.log("\n--------------balanceOf--------------\n");
    console.log(`balanceOf command called - fromAddress: ${fromAddress}, contractAddress: ${contractAddress}\n`);
    await transferUtil.balanceOf(connect(url), fromAddress, contractAddress, abi);
}

async function recoverTx(cmdObj) {
    const {raw} = readParams(cmdObj, ['raw']);

    console.log("\n--------------recoverTx--------------\n");
    console.log(`recoverTx command called - raw: ${raw}\n`);
    const tx = decodeUtil.parse(raw);
    console.log(`decoded Tx: ${JSON.stringify(tx, null, 4)}`);
    console.log(`address : ${tx.from}`);
}

async function txPool(cmdObj) {
    const {cmd, url} = readParams(cmdObj, ['cmd', 'url']);

    console.log("\n--------------txPool--------------\n");
    console.log(`txPool command called - cmd: ${cmd}, url: ${url}\n`);
    const method = ["content", "inspect", "status"].includes(cmd) ? cmd : "content";
    const ret = await connect(url).send(`txpool_${method}`);
    console.log(JSON.stringify(ret, null, 4));
}

async function getBlockTxs(cmdObj) {
    const {url, start, end, filterAddress, abi} = readParams(cmdObj, ['url', 'start', 'end', 'filterAddress', 'abi']);

    console.log("\n--------------get block transactions--------------\n");
    console.log(`getBlockTxs command called - start: ${start}, end: ${end}, filterAddress: ${filterAddress}, abi length: ${abi ? abi.length : 0}\n`);
    await txUtil.getBlockTxs(connect(url), start, end, filterAddress, abi);
}

async function getTx(cmdObj) {
    const {url, hash, abi} = readParams(cmdObj, ['url', 'hash', 'abi']);

    console.log("\n--------------get transaction by hash--------------\n");
    console.log(`getTx command called - raw: ${hash}, abi length: ${abi ? abi.length : 0}\n`);
    await txUtil.getTxHash(connect(url), hash, abi);
}

function decode(cmdObj) {
    const {raw, abi} = readParams(cmdObj, ['raw', 'abi']);

    console.log("\n--------------decode--------------\n");
    console.log(`decode command called - raw: ${raw}, abi length: ${abi ? abi.length : 0}\n`);
    decodeUtil.decode(raw, abi);
}

async function callWeb3(cmdObj) {
    const {method, parameters} = cmdObj;
    console.log("\n--------------callWeb3--------------\n");
    await callWeb3Utils.callWeb3Utils({web3Utils: require('web3-utils'), method, parameters});
}

async function signRawTx(cmdObj) {
    const {url, ...params} = readParams(cmdObj, CONTRACT_CALL);

    console.log("\n--------------signRawTx--------------\n");
    await callContractUtil.signRawTx({client: connect(url), ...params, parameters: cmdObj.parameters});
}

async function callContract(cmdObj) {
    const {url, ...params} = readParams(cmdObj, CONTRACT_CALL);

    console.log("\n--------------callContract--------------\n");
    await callContractUtil.callContract({client: connect(url), ...params, parameters: cmdObj.parameters});
}

async function callContractReturnValue(cmdObj) {
    const {url, ...params} = readParams(cmdObj, CONTRACT_CALL);

    console.log("\n--------------callContract--------------\n");
    await callContractUtil.callContractReturnValue({client: connect(url), ...params, parameters: cmdObj.parameters});
}

async function transferEth(cmdObj) {
    const {url, ...params} = readParams(cmdObj, [...NODE, 'fromAddress', 'fromAddressPK', 'toAddress', 'money']);

    console.log("\n--------------Transfer ETH--------------\n");
    console.log(`transfer command called - fromAddress: ${params.fromAddress}, toAddress: ${params.toAddress}, money: ${params.money}`);
    await transferEthUtil.transferEth({client: connect(url), ...params});
}

async function transferEthWithPassword(cmdObj) {
    const {url, ...params} = readParams(cmdObj, [...NODE, 'fromAddress', 'toAddress', 'money', 'password']);

    console.log("\n--------------Transfer ETH By Personal Account--------------\n");
    console.log(`transfer command called - fromAddress: ${params.fromAddress}, toAddress: ${params.toAddress}, money: ${params.money}, config.url: ${url}`);
    await transferEthUtil.transferEthByPersonalAccount({client: connect(url), ...params});
}

async function transfer(cmdObj) {
    const {url, ...params} = readParams(cmdObj, [...NODE, 'contractAddress', 'fromAddress', 'fromAddressPK', 'toAddress', 'abi', 'money']);

    console.log("\n--------------Transfer--------------\n");
    console.log(`transfer command called - contractAddress: ${params.contractAddress}, fromAddress: ${params.fromAddress}, toAddress: ${params.toAddress}, money: ${params.money}`);
    await transferUtil.transfer({client: connect(url), ...params});
}

async function transferWithPassword(cmdObj) {
    const {url, ...params} = readParams(cmdObj, [...NODE, 'contractAddress', 'fromAddress', 'toAddress', 'abi', 'money', 'password']);

    console.log("\n--------------Transfer By Personal Account--------------\n");
    console.log(`transfer command called - contractAddress: ${params.contractAddress}, fromAddress: ${params.fromAddress}, toAddress: ${params.toAddress}, money: ${params.money}`);
    await transferUtil.transferByPersonalAccount({client: connect(url), ...params});
}

function privateKeyToPublicKey(cmdObj) {
    console.log(JSON.stringify(inspect.privateKeyToPublicKey(cmdObj.privateKey), null, 4));
}
