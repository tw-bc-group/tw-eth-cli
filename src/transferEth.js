const {fromSmallestUnit, toSmallestUnit} = require('./params');
const {sendFromNode, sendSigned, signTransaction, unlock} = require('./transaction');

const getEther = async (client, address) => fromSmallestUnit(await client.getBalance(address), 18);

exports.transferEthByPersonalAccount = async function (
    {
        client,
        fromAddress,
        toAddress,
        money,
        password = "",
        gasPrice,
        gasLimit = 210000
    }) {
    const value = toSmallestUnit(money, 18);

    await unlock(client, fromAddress, password);
    console.log(`beforeBalance: ${await getEther(client, fromAddress)}`);
    const receipt = await sendFromNode(client, {fromAddress, to: toAddress, value, gasPrice, gasLimit});
    await report(client, fromAddress, toAddress, receipt);
};

exports.transferEth = async function (
    {
        client,
        fromAddress,
        fromAddressPK,
        toAddress,
        money,
        gasPrice,
        gasLimit = 210000
    }) {
    const value = toSmallestUnit(money, 18);
    const tx = await signTransaction(client, {fromAddress, fromAddressPK, to: toAddress, value, gasPrice, gasLimit});
    console.log(`beforeBalance: ${await getEther(client, fromAddress)}`);
    const receipt = await sendSigned(client, tx);
    await report(client, fromAddress, toAddress, receipt);
};

async function report(client, fromAddress, toAddress, receipt) {
    console.log(`afterBalanceFrom:${await getEther(client, fromAddress)}, afterBalanceTo:${await getEther(client, toAddress)}`);
    console.log(`Receipt: ${JSON.stringify(receipt, null, 4)}`);
}
