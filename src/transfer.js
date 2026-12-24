const {resolveGasPrice, toSmallestUnit} = require('./params');

/**
 * transfer By Personal Account, you should confirm account in your geth
 * @param web3
 * @param contractAddress
 * @param fromAddress
 * @param toAddress
 * @param abi
 * @param money
 * @param password
 * @param gasPrice
 * @param gasLimit
 * @returns {Promise<void>}
 */
exports.transferByPersonalAccount = async function transfer(web3, contractAddress, fromAddress, toAddress, abi, money, password = "", gasPrice, gasLimit = 210000) {
    const erc20Contract = new web3.eth.Contract(abi, contractAddress, {from: fromAddress});
    const adjustMoney = await CalcMoney(erc20Contract, money);

    await balance(erc20Contract, fromAddress);

    // Signs data using a specific account
    // Sending your account password over an unsecured HTTP RPC connection is highly unsecure.
    let unlock = await web3.eth.personal.unlockAccount(fromAddress, password, 600);
    console.log(`unlock ${fromAddress} : ${unlock}`);

    // web3.eth.personal.signTransaction if do not call unlockAccount
    let receipt = await erc20Contract.methods.transfer(toAddress, adjustMoney).send({
        from: fromAddress,
        gasPrice: await resolveGasPrice(web3, gasPrice),
        gas: gasLimit
    });
    console.log(`Receipt: ${JSON.stringify(receipt.blockHash, null, 4)}`);
    await balance(erc20Contract, fromAddress);
};

/**
 * transfer with private key of  fromAddress
 * @param web3
 * @param contractAddress
 * @param fromAddress
 * @param fromAddressPK
 * @param toAddress
 * @param abi
 * @param money
 * @param gasPrice
 * @param gasLimit
 * @returns {Promise<void>}
 */
exports.transfer = async function transfer(web3, contractAddress, fromAddress, fromAddressPK, toAddress, abi, money, gasPrice, gasLimit = 210000) {
    const erc20Contract = new web3.eth.Contract(abi, contractAddress);

    await balance(erc20Contract, fromAddress);
    const adjustMoney = await CalcMoney(erc20Contract, money);
    const data = erc20Contract.methods.transfer(toAddress, adjustMoney).encodeABI();
    const nonce = await web3.eth.getTransactionCount(fromAddress);
    const tx = await web3.eth.accounts.signTransaction({
        nonce: web3.utils.toHex(nonce),
        to: contractAddress, // note: this is contractAddress, not toAddress
        value: 0,
        gasPrice: web3.utils.toHex(await resolveGasPrice(web3, gasPrice)),
        gasLimit: web3.utils.toHex(gasLimit),
        data: data
    }, fromAddressPK);

    const receipt = await web3.eth.sendSignedTransaction(tx.rawTransaction);
    console.log(`receipt: ${JSON.stringify(receipt, null, 4)}`);
    await balance(erc20Contract, fromAddress);
};

exports.balanceOf = async function balanceOf(web3, address, contractAddress, abi) {
    const eth = await web3.eth.getBalance(address);
    console.log(`eth.getBalance : ${web3.utils.fromWei(eth, "ether")}`);
    if (contractAddress && abi) {
        const erc20Contract = new web3.eth.Contract(abi, contractAddress);
        await balance(erc20Contract, address)
    }
}

/**
 * @return {string}
 */
async function CalcMoney(erc20Contract, value) {
    const decimal = await erc20Contract.methods.decimals().call();
    const adjustedValue = toSmallestUnit(value, decimal);
    console.log(`CalcMoney: decimal:${decimal}, value:${value}, adjustedValue:${adjustedValue}`);
    return adjustedValue;
}

async function balance(erc20Contract, fromAddress) {
    const decimal = await erc20Contract.methods.decimals().call();
    const name = await erc20Contract.methods.name().call();
    const symbol = await erc20Contract.methods.symbol().call();

    const balance = await erc20Contract.methods.balanceOf(fromAddress).call();
    const adjustedBalance = balance / Math.pow(10, decimal);
    console.log(`balance: name:${name}, symbol:${symbol}, balance:${adjustedBalance}`);
}