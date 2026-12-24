const {Interface, Result, isHexString} = require('ethers');

function toInterface(abi) {
    if (!Array.isArray(abi)) {
        throw new Error('abi is required, set it with -a <json> or "abi" in the config file');
    }
    return new Interface(abi);
}

function getMethod(iface, method, parameters) {
    if (!method) {
        throw new Error('method is required, set it with -m <method> or "method" in the config file');
    }
    // pick an overloaded method by the number of parameters
    const overloads = iface.fragments.filter(({type, name, inputs}) =>
        type === 'function' && name === method && inputs.length === parameters.length);
    const fragment = overloads.length === 1 ? overloads[0] : iface.getFunction(method, parameters);
    if (!fragment) {
        throw new Error(`method ${method} is not in the abi`);
    }
    return fragment;
}

/**
 * Accept short values for fixed size bytes, "0x12" as bytes4 is 0x12000000.
 */
function padBytes({baseType, type, arrayChildren}, value) {
    if (baseType === 'array' && Array.isArray(value)) {
        return value.map(item => padBytes(arrayChildren, item));
    }
    const match = /^bytes(\d+)$/.exec(type);
    if (match && isHexString(value)) {
        return value.padEnd(2 + match[1] * 2, '0');
    }
    return value;
}

/**
 * Decoded integers are BigInt, which JSON does not support, so show them as decimal strings.
 */
function toPlain(value) {
    if (value instanceof Result) {
        return value.toArray().map(toPlain);
    }
    return typeof value === 'bigint' ? value.toString() : value;
}

const lowerCaseAddress = (type, value) => {
    if (Array.isArray(value)) {
        return value.map(item => lowerCaseAddress(type, item));
    }
    return type.startsWith('address') ? value.toLowerCase() : value;
};

const describe = (inputs, args) => inputs.map(({name, type}, i) => ({
    name,
    value: lowerCaseAddress(type, toPlain(args[i])),
    type
}));

exports.encodeCall = function (abi, method, parameters) {
    const iface = toInterface(abi);
    const fragment = getMethod(iface, method, parameters);
    const values = parameters.map((value, i) => fragment.inputs[i] ? padBytes(fragment.inputs[i], value) : value);
    return iface.encodeFunctionData(fragment, values);
};

/**
 * @return a single value, or an object by position and name when the method returns several
 */
exports.decodeReturn = function (abi, method, parameters, data) {
    const iface = toInterface(abi);
    const fragment = getMethod(iface, method, parameters);
    if (data === '0x' && fragment.outputs.length > 0) {
        throw new Error(`${method} returned nothing, check the contract address and abi`);
    }
    const values = toPlain(iface.decodeFunctionResult(fragment, data));
    if (values.length <= 1) {
        return values[0];
    }
    const result = {};
    fragment.outputs.forEach(({name}, i) => {
        result[i] = values[i];
        if (name) {
            result[name] = values[i];
        }
    });
    return result;
};

exports.decodeMethod = function (abi, data) {
    const parsed = toInterface(abi).parseTransaction({data});
    return parsed ? {name: parsed.name, params: describe(parsed.fragment.inputs, parsed.args)} : undefined;
};

/**
 * Logs which are not described by the abi are skipped.
 */
exports.decodeLogs = function (abi, logs) {
    const iface = toInterface(abi);
    return logs.map(log => {
        let parsed;
        try {
            parsed = iface.parseLog(log);
        } catch (e) {
            // same event signature, but different indexed parameters
        }
        return parsed && {
            name: parsed.name,
            events: describe(parsed.fragment.inputs, parsed.args),
            address: log.address
        };
    }).filter(Boolean);
};
