const {FetchRequest, WebSocketProvider, getAddress, id, isAddress} = require('ethers');

const POLLING_INTERVAL = 1000;
const POLLING_TIMEOUT = 750 * 1000;

const openConnections = [];

/**
 * Talk JSON-RPC to the node directly. The providers of ethers keep retrying forever when the node is down,
 * and reject valid quorum blocks, e.g. raft uses nanosecond timestamps.
 */
exports.connect = function (url) {
    if (!url) {
        throw new Error('url is required, set "url" in the config file');
    }
    const send = /^wss?:/i.test(url) ? webSocketSender(url) : httpSender(url);
    return {
        send,
        getGasPrice: async () => BigInt(await send('eth_gasPrice')),
        getBalance: async address => BigInt(await send('eth_getBalance', [address, 'latest'])),
        getNonce: async address => Number(await send('eth_getTransactionCount', [address, 'latest'])),
        getChainId: async () => BigInt(await send('eth_chainId')),
        getBlockNumber: async () => Number(await send('eth_blockNumber')),
        waitForReceipt: hash => waitForReceipt(send, hash)
    };
};

/**
 * An open websocket keeps the process alive, so close it when the command is done.
 */
exports.closeAll = function () {
    openConnections.splice(0).forEach(connection => connection.destroy());
};

function httpSender(url) {
    let nextId = 1;
    return async function (method, params = []) {
        const request = new FetchRequest(url);
        request.body = {jsonrpc: '2.0', id: nextId++, method, params};
        const response = await request.send();
        let reply;
        try {
            reply = response.bodyJson;
        } catch (e) {
            response.assertOk();
            throw new Error(`invalid JSON RPC response from the node for ${method}`);
        }
        if (reply && reply.error) {
            throw new Error(`the node returned an error for ${method}: ${reply.error.message}`);
        }
        response.assertOk();
        return reply.result;
    };
}

function webSocketSender(url) {
    const provider = new WebSocketProvider(url);
    openConnections.push(provider);
    const failed = new Promise((resolve, reject) => {
        provider.websocket.onerror = e => reject(new Error(`cannot connect to the node: ${e.message || url}`));
    });
    failed.catch(() => {}); // reported by whichever call is waiting
    return async function (method, params = []) {
        try {
            return await Promise.race([provider.send(method, params), failed]);
        } catch (e) {
            const reason = e.error && e.error.message;
            throw reason ? new Error(`the node returned an error for ${method}: ${reason}`) : e;
        }
    };
}

async function waitForReceipt(send, hash) {
    const deadline = Date.now() + POLLING_TIMEOUT;
    while (Date.now() < deadline) {
        const receipt = await send('eth_getTransactionReceipt', [hash]);
        if (receipt && receipt.blockHash) {
            const formatted = exports.formatReceipt(receipt);
            if (formatted.status === false) {
                throw new Error(`Transaction has been reverted by the EVM:\n${JSON.stringify(formatted, null, 4)}`);
            }
            return formatted;
        }
        await new Promise(resolve => setTimeout(resolve, POLLING_INTERVAL));
    }
    throw new Error(`transaction ${hash} was sent but is still not mined, check it later with getTx`);
}

function format(object, formatters) {
    const result = {...object};
    for (const [key, formatter] of Object.entries(formatters)) {
        if (result[key] !== undefined && result[key] !== null) {
            result[key] = formatter(result[key]);
        }
    }
    return result;
}

const decimal = value => BigInt(value).toString();
const number = value => Number.isSafeInteger(Number(value)) ? Number(value) : decimal(value);
const checksum = value => isAddress(value) ? getAddress(value) : null;

exports.formatTransaction = tx => format(tx, {
    blockNumber: number, transactionIndex: number, nonce: number, gas: number,
    gasPrice: decimal, value: decimal, from: checksum, to: checksum
});

exports.formatReceipt = receipt => receipt && format(receipt, {
    blockNumber: number, transactionIndex: number, cumulativeGasUsed: number, gasUsed: number,
    contractAddress: checksum, status: value => Number(value) !== 0, logs: logs => logs.map(formatLog)
});

function formatLog(log) {
    const formatted = format(log, {blockNumber: number, transactionIndex: number, logIndex: number, address: checksum});
    if ([log.blockHash, log.transactionHash, log.logIndex].every(value => typeof value === 'string')) {
        const key = [log.blockHash, log.transactionHash, log.logIndex].map(value => value.replace('0x', '')).join('');
        formatted.id = 'log_' + id(key).slice(2, 10);
    }
    return formatted;
}
