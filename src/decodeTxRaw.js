const {Transaction} = require('ethers');
const {decodeMethod} = require('./abi');

exports.parse = function (raw) {
    const tx = Transaction.from(raw);
    const {sig, ...fields} = tx.toJSON();
    const {networkV, v, r, s} = tx.signature || {};
    return {hash: tx.hash, from: tx.from, ...fields, chainId: Number(tx.chainId), v: Number(networkV || v), r, s};
};

exports.decode = function (raw, abi) {
    const decodedTx = exports.parse(raw);
    console.log(`decoded Tx: ${JSON.stringify(decodedTx, null, 4)}`);

    if (abi) {
        console.log(`decoded data : ${JSON.stringify(decodeMethod(abi, decodedTx.data), null, 4)}\n`);
    }
};
