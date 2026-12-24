const {Wallet, getBytes, hashMessage, isHexString, toQuantity, Signature, verifyMessage} = require('ethers');

// a message in hex is signed as bytes, anything else as text
const toMessage = message => isHexString(message) ? getBytes(message) : message;

exports.sign = async function sign({privateKey, message = "hello world"}) {
    if (!privateKey) {
        throw new Error('private key is required, set it with -k <privateKey> or "privateKey" in the config file');
    }
    const messageHash = hashMessage(toMessage(message));
    console.log(`hash : ${messageHash}`);
    const signature = await new Wallet(privateKey).signMessage(toMessage(message));
    const {v, r, s} = Signature.from(signature);
    console.log(`signature : ${JSON.stringify({message, messageHash, v: toQuantity(v), r, s, signature}, null, 4)}`);
};

exports.recover = async function recover({signature, message = "hello world"}) {
    console.log(`address : ${verifyMessage(toMessage(message), signature)}`);
};
