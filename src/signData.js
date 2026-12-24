exports.sign = async function sign({web3, privateKey, message = "hello world"}) {
    const hash = web3.eth.accounts.hashMessage(message);
    console.log(`hash : ${hash}`);
    const signature = web3.eth.accounts.sign(message, privateKey);
    console.log(`signature : ${JSON.stringify(signature, null, 4)}`);
};

exports.recover = async function recover({web3, signature, message = "hello world"}) {
    const address = web3.eth.accounts.recover(message, signature);
    console.log(`address : ${address}`);
};
