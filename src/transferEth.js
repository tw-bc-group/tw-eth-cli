const {resolveGasPrice, toSmallestUnit} = require('./params');

exports.transferEthByPersonalAccount = async function (
    {
        web3,
        fromAddress,
        toAddress,
        money,
        password = "",
        gasPrice,
        gasLimit = 210000
    }) {
    const value = toSmallestUnit(money, 18);

    let unlock = await web3.eth.personal.unlockAccount(fromAddress, password, 600);
    console.log(`unlock ${fromAddress} : ${unlock}`);

    const beforeBalance = await web3.eth.getBalance(fromAddress);
    console.log(`beforeBalance: ${web3.utils.fromWei(beforeBalance)}`);
    const nonce = await web3.eth.getTransactionCount(fromAddress);

    const receipt = await web3.eth.sendTransaction({
        from: fromAddress,
        to: toAddress,
        value,
        gasPrice: web3.utils.toHex(await resolveGasPrice(web3, gasPrice)),
        gasLimit: web3.utils.toHex(gasLimit),
        nonce
    });
    const afterBalanceFrom = await web3.eth.getBalance(fromAddress);
    const afterBalanceTo = await web3.eth.getBalance(toAddress);
    console.log(`afterBalanceFrom:${web3.utils.fromWei(afterBalanceFrom)}, afterBalanceTo:${web3.utils.fromWei(afterBalanceTo)}`);
    console.log(`Receipt: ${JSON.stringify(receipt, null, 4)}`);
};

exports.transferEth = async function (
    {
        web3,
        fromAddress,
        fromAddressPK,
        toAddress,
        money,
        gasPrice,
        gasLimit = 210000
    }) {
    const value = toSmallestUnit(money, 18);
    const nonce = await web3.eth.getTransactionCount(fromAddress);
    const tx = await web3.eth.accounts.signTransaction({
        nonce: web3.utils.toHex(nonce),
        to: toAddress,
        value,
        gasPrice: web3.utils.toHex(await resolveGasPrice(web3, gasPrice)),
        gasLimit: web3.utils.toHex(gasLimit)
    }, fromAddressPK);
    const beforeBalance = await web3.eth.getBalance(fromAddress);
    console.log(`beforeBalance: ${web3.utils.fromWei(beforeBalance)}`);
    const receipt = await web3.eth.sendSignedTransaction(tx.rawTransaction);
    const afterBalanceFrom = await web3.eth.getBalance(fromAddress);
    const afterBalanceTo = await web3.eth.getBalance(toAddress);
    console.log(`afterBalanceFrom:${web3.utils.fromWei(afterBalanceFrom)}, afterBalanceTo:${web3.utils.fromWei(afterBalanceTo)}`);
    console.log(`Receipt: ${JSON.stringify(receipt, null, 4)}`);
};
