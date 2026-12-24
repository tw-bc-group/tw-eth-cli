const os = require('os');
const path = require('path');
const {formatUnits} = require('ethers');

/**
 * Convert a decimal amount to its smallest unit with string arithmetic only, so no precision is lost.
 * @param {string|number} money e.g. "1.1"
 * @param {string|number} decimals e.g. 18
 * @return {string} integer string, e.g. "1100000000000000000"
 */
exports.toSmallestUnit = function (money, decimals) {
    if (money === undefined || money === null || money === '') {
        throw new Error('money is required, set it with -m <money> or "money" in the config file');
    }
    const value = String(money).trim();
    if (!/^(\d+\.?\d*|\.\d+)$/.test(value)) {
        throw new Error(`invalid money: ${value}`);
    }
    const places = Number(decimals);
    const [whole, fraction = ''] = value.split('.');
    const significant = fraction.replace(/0+$/, '');
    if (significant.length > places) {
        throw new Error(`invalid money: ${value} has more than ${places} decimal places`);
    }
    return (whole + significant.padEnd(places, '0')).replace(/^0+(?=\d)/, '');
};

/**
 * The reverse of toSmallestUnit, without a trailing ".0".
 */
exports.fromSmallestUnit = function (value, decimals) {
    return formatUnits(value, Number(decimals)).replace(/\.0$/, '');
};

/**
 * abi is an array in the config file, but a JSON string on the command line.
 */
exports.parseAbi = function (abi) {
    if (typeof abi !== 'string') {
        return abi;
    }
    let parsed;
    try {
        parsed = JSON.parse(abi);
    } catch (e) {
        throw new Error(`abi is not valid JSON: ${e.message}`);
    }
    if (!Array.isArray(parsed)) {
        throw new Error('abi should be a JSON array');
    }
    return parsed;
};

// options which are named differently in the config file
const OPTION_NAMES = {fromAddress: 'from', toAddress: 'to', fromAddressPK: 'pk', contractAddress: 'contract'};

/**
 * Pick the named parameters. The command line has priority over the config file.
 */
exports.mergeOptions = function (options, config, names) {
    const params = {};
    for (const name of names) {
        const option = options[name] !== undefined ? options[name] : options[OPTION_NAMES[name]];
        // an empty option falls back to the config, except money: -m "$UNSET" must not transfer another amount
        const isSet = name === 'money' ? option !== undefined : Boolean(option);
        params[name] = isSet ? option : config[name];
    }
    if (names.includes('abi')) {
        params.abi = exports.parseAbi(params.abi);
    }
    return params;
};

/**
 * Resolve ~ and paths relative to the current directory.
 */
exports.resolvePath = function (file) {
    return path.resolve(file.replace(/^~(?=$|[/\\])/, () => os.homedir()));
};

/**
 * Use the configured gas price (0 is valid, e.g. for quorum), otherwise ask the node.
 */
exports.resolveGasPrice = async function (client, gasPrice) {
    if (gasPrice === undefined || gasPrice === null) {
        return client.getGasPrice();
    }
    return gasPrice;
};
