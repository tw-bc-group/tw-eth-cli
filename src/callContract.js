const {toQuantity} = require('ethers');
const {decodeReturn, encodeCall} = require('./abi');
const {sendSigned, signTransaction} = require('./transaction');

exports.callContract = async function callContract(options) {
    const tx = await signRawTx(options);
    const receipt = await sendSigned(options.client, tx);
    console.log(`receipt: ${JSON.stringify(receipt, null, 4)}`);
};

async function signRawTx({
                             client,
                             contractAddress,
                             method,
                             fromAddress,
                             fromAddressPK,
                             abi,
                             parameters = [],
                             gasPrice,
                             gasLimit = 210000
                         }) {

    console.log(`signRawTx - method: ${method}, parameters: ${parameters}, contractAddress:${contractAddress}`);
    const tx = await signTransaction(client, {
        fromAddress,
        fromAddressPK,
        to: contractAddress, // note: this is contractAddress, not toAddress
        data: encodeCall(abi, method, parameters),
        gasPrice,
        gasLimit
    });

    console.log(`tx: ${JSON.stringify(tx, null, 4)}`);
    return tx;
}

exports.signRawTx = signRawTx;

async function readContract({client, contractAddress, method, fromAddress, abi, parameters = [], gasPrice, gasLimit}) {
    const data = await client.send('eth_call', [{
        ...(fromAddress && {from: fromAddress}),
        to: contractAddress,
        data: encodeCall(abi, method, parameters),
        ...(gasPrice != null && {gasPrice: toQuantity(gasPrice)}),
        ...(gasLimit != null && {gas: toQuantity(gasLimit)})
    }, 'latest']);
    return decodeReturn(abi, method, parameters, data);
}

exports.readContract = readContract;

exports.callContractReturnValue = async function ({gasLimit = 210000, ...options}) {
    const {method, parameters = [], contractAddress} = options;
    console.log(`callContract - method: ${method}, parameters: ${parameters}, contractAddress:${contractAddress}`);
    const data = await readContract({...options, gasLimit});
    console.log(`data: ${JSON.stringify(data, null, 4)}`);
};
