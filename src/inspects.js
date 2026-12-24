const {SigningKey, computeAddress} = require('ethers');

exports.privateKeyToPublicKey = function (privateKey) {
    if (!privateKey) {
        throw new Error('private key is required, set it with -k <privateKey>');
    }
    const {publicKey, compressedPublicKey} = new SigningKey(privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`);
    return {publicKey, compressedPublicKey, address: computeAddress(publicKey)};
};
