const http = require('http');
const {AbiCoder, Transaction, id: keccak, parseEther, toQuantity} = require('ethers');

const encode = (type, value) => AbiCoder.defaultAbiCoder().encode([type], [value]);
const selector = signature => keccak(signature).slice(0, 10);

const HASH = '0x' + 'ab'.repeat(32);
const BLOCK_HASH = '0x' + 'cd'.repeat(32);

exports.GAS_PRICE = 1000000007;

exports.abi = [
    {type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{name: '', type: 'uint8'}]},
    {type: 'function', name: 'name', stateMutability: 'view', inputs: [], outputs: [{name: '', type: 'string'}]},
    {type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{name: '', type: 'string'}]},
    {
        type: 'function', name: 'balanceOf', stateMutability: 'view',
        inputs: [{name: 'owner', type: 'address'}], outputs: [{name: '', type: 'uint256'}]
    },
    {
        type: 'function', name: 'transfer', stateMutability: 'nonpayable',
        inputs: [{name: 'to', type: 'address'}, {name: 'value', type: 'uint256'}], outputs: [{name: '', type: 'bool'}]
    }
];

/**
 * A minimal JSON-RPC node holding one ERC20 token with 18 decimals.
 * `calls` records every method, `sent` every transaction submitted to the node.
 * Change `methods` and `receipt` to make it answer differently.
 */
exports.start = async function ({from, to}) {
    const calls = [];
    const sent = [];
    const receipt = {
        transactionHash: HASH, transactionIndex: '0x0', blockHash: BLOCK_HASH, blockNumber: '0x1',
        from, to, cumulativeGasUsed: '0x5208', gasUsed: '0x5208', contractAddress: null, logs: [], status: '0x1'
    };
    const transaction = {
        hash: HASH, nonce: '0x0', blockHash: BLOCK_HASH, blockNumber: '0x1', transactionIndex: '0x0',
        from, to, value: '0x0', gas: '0x5208', gasPrice: '0x0', input: '0x'
    };
    const tokenCalls = {
        [selector('decimals()')]: encode('uint8', 18),
        [selector('name()')]: encode('string', 'Token'),
        [selector('symbol()')]: encode('string', 'TKN'),
        [selector('balanceOf(address)')]: encode('uint256', parseEther('5'))
    };
    const methods = {
        eth_chainId: () => '0x1',
        net_version: () => '1',
        eth_gasPrice: () => toQuantity(exports.GAS_PRICE),
        eth_blockNumber: () => '0xa',
        eth_getTransactionCount: () => '0x0',
        eth_getBalance: () => toQuantity(parseEther('2')),
        eth_call: ([{data}]) => tokenCalls[data.slice(0, 10)],
        personal_unlockAccount: () => true,
        eth_sendRawTransaction: ([raw]) => {
            sent.push(Transaction.from(raw));
            return HASH;
        },
        eth_sendTransaction: ([tx]) => {
            sent.push(tx);
            return HASH;
        },
        eth_getTransactionReceipt: () => receipt,
        eth_getTransactionByHash: () => transaction,
        eth_getBlockByNumber: ([number]) => ({
            number, hash: BLOCK_HASH, difficulty: '0x0', totalDifficulty: '0x0', gasLimit: '0x0', gasUsed: '0x0',
            size: '0x0', timestamp: '0x18bcfe56800fffff' /* quorum raft: nanoseconds */, transactions: [transaction]
        })
    };

    const server = http.createServer((req, res) => {
        let body = '';
        req.on('data', data => body += data);
        req.on('end', () => {
            const {id, method, params} = JSON.parse(body);
            calls.push(method);
            const reply = methods[method]
                ? {result: methods[method](params)}
                : {error: {code: -32601, message: `${method} is not supported by the fake node`}};
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({jsonrpc: '2.0', id, ...reply}));
        });
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return {
        calls,
        sent,
        methods,
        receipt,
        url: `http://127.0.0.1:${server.address().port}`,
        stop: () => new Promise(resolve => server.close(resolve))
    };
};
