const {Transaction, Wallet, getAddress, toQuantity} = require('ethers');
const {resolveGasPrice} = require('./params');

function requireAddress(name, address) {
    if (!address) {
        // without this check a transaction with no recipient would create a contract
        throw new Error(`${name} is required`);
    }
    return getAddress(address);
}

/**
 * Sign a legacy transaction, which every chain including quorum accepts.
 */
exports.signTransaction = async function (client, {fromAddress, fromAddressPK, to, value = 0, data = '0x', gasPrice, gasLimit}) {
    if (!fromAddressPK) {
        throw new Error('private key is required, set it on the command line or "fromAddressPK" in the config file');
    }
    const from = requireAddress('from address', fromAddress);
    const rawTransaction = await new Wallet(fromAddressPK).signTransaction({
        type: 0,
        chainId: await client.getChainId(),
        nonce: await client.getNonce(from),
        to: requireAddress('to address', to),
        value,
        data,
        gasPrice: await resolveGasPrice(client, gasPrice),
        gasLimit
    });
    const {unsignedHash: messageHash, signature, hash: transactionHash} = Transaction.from(rawTransaction);
    return {
        messageHash,
        v: toQuantity(signature.networkV || signature.v),
        r: signature.r,
        s: signature.s,
        rawTransaction,
        transactionHash
    };
};

exports.sendSigned = async function (client, {rawTransaction}) {
    return client.waitForReceipt(await client.send('eth_sendRawTransaction', [rawTransaction]));
};

/**
 * Unlock an account managed by the node, and let the node sign.
 * Sending your account password over an unsecured HTTP RPC connection is highly unsecure.
 */
exports.unlock = async function (client, fromAddress, password) {
    const unlocked = await client.send('personal_unlockAccount', [requireAddress('from address', fromAddress), password, 600]);
    console.log(`unlock ${fromAddress} : ${unlocked}`);
};

exports.sendFromNode = async function (client, {fromAddress, to, value = 0, data, gasPrice, gasLimit}) {
    const hash = await client.send('eth_sendTransaction', [{
        from: requireAddress('from address', fromAddress),
        to: requireAddress('to address', to),
        value: toQuantity(value),
        gas: toQuantity(gasLimit),
        gasPrice: toQuantity(await resolveGasPrice(client, gasPrice)),
        ...(data && {data})
    }]);
    return client.waitForReceipt(hash);
};
