const {toQuantity} = require('ethers');
const {decodeLogs} = require('./abi');
const {formatReceipt, formatTransaction} = require('./client');

async function getTxHash(client, hash, abi) {
    const tx = await client.send('eth_getTransactionByHash', [hash]);
    if (!tx) {
        throw new Error(`transaction ${hash} not found`);
    }
    console.log(`tx : ${JSON.stringify(formatTransaction(tx), null, 4)}`);
    const input = Buffer.from(tx.input.slice(2), 'hex').toString('latin1');
    console.log(`input : ${JSON.stringify(input, null, 4)}`);
    const receipt = formatReceipt(await client.send('eth_getTransactionReceipt', [hash]));
    console.log(`receipt : ${JSON.stringify(receipt, null, 4)}`);
    if (abi && receipt && receipt.logs) {
        const decodedLogs = decodeLogs(abi, receipt.logs);
        if (decodedLogs.length > 0) {
            console.log(`receipt.logs : ${JSON.stringify(decodedLogs, null, 4)}\n`);
        }
    }
}

exports.getTxHash = getTxHash;

exports.getBlockTxs = async function getBlockTxs(client, startBlockNumber, endBlockNumber, filterAddress, abi) {
    if (endBlockNumber == null) {
        endBlockNumber = await client.getBlockNumber();
        console.log("Using endBlockNumber: " + endBlockNumber);
    }
    if (startBlockNumber == null) {
        startBlockNumber = Math.max(endBlockNumber - 100, 0);
        console.log("Using startBlockNumber: " + startBlockNumber);
    }
    // block numbers from the command line are strings, compare them as numbers
    startBlockNumber = Number(startBlockNumber);
    endBlockNumber = Number(endBlockNumber);
    const filter = filterAddress && filterAddress !== "*" ? filterAddress.toLowerCase() : null;
    for (let i = endBlockNumber; i >= startBlockNumber; i--) {
        if (i % 1000 === 0) {
            console.log("Searching block " + i);
        }
        const block = await client.send('eth_getBlockByNumber', [toQuantity(i), true]);
        if (block != null && block.transactions != null) {
            for (const e of block.transactions) {
                if (!filter || [e.from, e.to].some(address => address && address.toLowerCase() === filter)) {
                    await getTxHash(client, e.hash, abi);
                }
            }
        }
    }
};
