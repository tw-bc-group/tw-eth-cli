async function getTxHash(web3, hash, abi) {
    const tx =  await web3.eth.getTransaction(hash);
    console.log(`tx : ${JSON.stringify(tx, null, 4)}`);
    const input = web3.utils.toAscii(tx.input);
    console.log(`input : ${JSON.stringify(input, null, 4)}`);
    const receipt = await web3.eth.getTransactionReceipt(hash);
    console.log(`receipt : ${JSON.stringify(receipt, null, 4)}`);
    if (abi && receipt && receipt.logs) {
        const abiDecoder = require('abi-decoder');
        abiDecoder.addABI(abi);
        const decodedLogs = abiDecoder.decodeLogs(receipt.logs);
        if (decodedLogs && decodedLogs.length > 0) {
            console.log(`receipt.logs : ${JSON.stringify(decodedLogs, null, 4)}\n`);
        }
    }
}

exports.getTxHash = getTxHash;

exports.getBlockTxs = async function getBlockTxs(web3, startBlockNumber, endBlockNumber, filterAddress, abi) {
    if (endBlockNumber == null) {
        endBlockNumber = await web3.eth.getBlockNumber();
        console.log("Using endBlockNumber: " + endBlockNumber);
    }
    if (startBlockNumber == null) {
        startBlockNumber = endBlockNumber - 100;
        console.log("Using startBlockNumber: " + startBlockNumber);
    }
    // block numbers from the command line are strings, compare them as numbers
    startBlockNumber = Number(startBlockNumber);
    endBlockNumber = Number(endBlockNumber);
    const filter = filterAddress && filterAddress !== "*" ? filterAddress.toLowerCase() : null;
    for (let i = endBlockNumber; i >= startBlockNumber; i--) {
        if (i % 1000 === 0) {
            console.log("Searching block " + i);
        }
        const block = await web3.eth.getBlock(i, true);
        if (block != null && block.transactions != null) {
            for (const e of block.transactions) {
                if (!filter || [e.from, e.to].some(address => address && address.toLowerCase() === filter)) {
                    await getTxHash(web3, e.hash, abi);
                }
            }
        }
    }
}