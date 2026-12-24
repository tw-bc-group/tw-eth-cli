const {encodeCall} = require('./abi');
const {readContract} = require('./callContract');
const {fromSmallestUnit, toSmallestUnit} = require('./params');
const {sendFromNode, sendSigned, signTransaction, unlock} = require('./transaction');

/**
 * transfer By Personal Account, you should confirm account in your geth
 */
exports.transferByPersonalAccount = async function (
    {
        client,
        contractAddress,
        fromAddress,
        toAddress,
        abi,
        money,
        password = "",
        gasPrice,
        gasLimit = 210000
    }) {
    const token = {client, contractAddress, abi};
    const data = await encodeTransfer(token, toAddress, money);
    await balance(token, fromAddress);

    await unlock(client, fromAddress, password);
    const receipt = await sendFromNode(client, {fromAddress, to: contractAddress, data, gasPrice, gasLimit});
    console.log(`Receipt: ${JSON.stringify(receipt.blockHash, null, 4)}`);
    await balance(token, fromAddress);
};

/**
 * transfer with private key of fromAddress
 */
exports.transfer = async function (
    {
        client,
        contractAddress,
        fromAddress,
        fromAddressPK,
        toAddress,
        abi,
        money,
        gasPrice,
        gasLimit = 210000
    }) {
    const token = {client, contractAddress, abi};
    const data = await encodeTransfer(token, toAddress, money);
    await balance(token, fromAddress);

    const tx = await signTransaction(client, {
        fromAddress,
        fromAddressPK,
        to: contractAddress, // note: this is contractAddress, not toAddress
        data,
        gasPrice,
        gasLimit
    });
    const receipt = await sendSigned(client, tx);
    console.log(`receipt: ${JSON.stringify(receipt, null, 4)}`);
    await balance(token, fromAddress);
};

exports.balanceOf = async function balanceOf(client, address, contractAddress, abi) {
    console.log(`eth.getBalance : ${fromSmallestUnit(await client.getBalance(address), 18)}`);
    if (contractAddress && abi) {
        await balance({client, contractAddress, abi}, address);
    }
};

async function encodeTransfer(token, toAddress, money) {
    if (!toAddress) {
        throw new Error('to address is required');
    }
    const decimal = await readContract({...token, method: 'decimals'});
    const adjustedValue = toSmallestUnit(money, decimal);
    console.log(`CalcMoney: decimal:${decimal}, value:${money}, adjustedValue:${adjustedValue}`);
    return encodeCall(token.abi, 'transfer', [toAddress, adjustedValue]);
}

async function balance(token, fromAddress) {
    const decimal = await readContract({...token, method: 'decimals'});
    const name = await readContract({...token, method: 'name'});
    const symbol = await readContract({...token, method: 'symbol'});

    const balance = await readContract({...token, method: 'balanceOf', parameters: [fromAddress]});
    console.log(`balance: name:${name}, symbol:${symbol}, balance:${fromSmallestUnit(balance, decimal)}`);
}
