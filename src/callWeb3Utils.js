exports.callWeb3Utils = async function callWeb3Utils({
                                                       web3Utils,
                                                       method,
                                                       parameters = []
                                                   }) {
    console.log(`callWeb3Utils - method: ${method}, parameters: ${parameters}`);
    const data = web3Utils[method](...parameters);
    console.log(`data: ${JSON.stringify(data, null, 4)}`);

};
