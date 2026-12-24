const path = require('path');
const untildify = require('untildify');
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

/**
 * Resolve ~ and paths relative to the current directory.
 */
exports.resolvePath = function (file) {
    return path.resolve(untildify(file));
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
