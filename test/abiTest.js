const {expect} = require('chai');
const {Interface} = require('ethers');
const {encodeCall, decodeReturn, decodeMethod, decodeLogs} = require('../src/abi');

const ADDRESS = '0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A';
const iface = new Interface([
    'function f(uint256 a)',
    'function f(uint256 a, uint256 b)',
    'function g(bytes4 b)',
    'function multi() view returns (uint256 a, address who, bool, uint256[] xs)',
    'function single() view returns (uint8)',
    'function to(address who, uint256 amount)',
    'event Sent(address indexed who, uint256 amount)'
]);
const abi = JSON.parse(iface.formatJson());

describe('abi', () => {
    it('picks an overloaded method by the number of parameters or the signature', () => {
        const one = iface.encodeFunctionData('f(uint256)', [3]);
        const two = iface.encodeFunctionData('f(uint256,uint256)', [3, 4]);
        expect(encodeCall(abi, 'f', ['3'])).to.equal(one);
        expect(encodeCall(abi, 'f', ['3', '4'])).to.equal(two);
        expect(encodeCall(abi, 'f(uint256,uint256)', ['3', '4'])).to.equal(two);
    });

    it('pads short values of fixed size bytes', () => {
        expect(encodeCall(abi, 'g', ['0x12'])).to.equal(iface.encodeFunctionData('g', ['0x12000000']));
    });

    it('explains a missing abi or method', () => {
        expect(() => encodeCall(undefined, 'f', [])).to.throw('abi is required');
        expect(() => encodeCall(abi, undefined, [])).to.throw('method is required');
        expect(() => encodeCall(abi, 'nope', [])).to.throw('method nope is not in the abi');
    });

    it('decodes a single return value', () => {
        expect(decodeReturn(abi, 'single', [], iface.encodeFunctionResult('single', [18]))).to.equal('18');
        expect(() => decodeReturn(abi, 'single', [], '0x')).to.throw('single returned nothing');
    });

    it('decodes several return values by position and name', () => {
        const data = iface.encodeFunctionResult('multi', [5, ADDRESS, true, [0, 7]]);
        expect(decodeReturn(abi, 'multi', [], data)).to.deep.equal({
            0: '5', a: '5', 1: ADDRESS, who: ADDRESS, 2: true, 3: ['0', '7'], xs: ['0', '7']
        });
    });

    it('decodes call data', () => {
        expect(decodeMethod(abi, iface.encodeFunctionData('to', [ADDRESS, 5]))).to.deep.equal({
            name: 'to',
            params: [
                {name: 'who', type: 'address', value: ADDRESS.toLowerCase()},
                {name: 'amount', type: 'uint256', value: '5'}
            ]
        });
        expect(decodeMethod(abi, '0x12345678')).to.equal(undefined);
    });

    it('decodes known logs and skips the others', () => {
        const log = {address: ADDRESS, ...iface.encodeEventLog('Sent', [ADDRESS, 5])};
        const unknown = {address: ADDRESS, topics: ['0x' + '00'.repeat(32)], data: '0x'};
        expect(decodeLogs(abi, [unknown, log, {...log, topics: []}])).to.deep.equal([{
            name: 'Sent',
            address: ADDRESS,
            events: [
                {name: 'who', type: 'address', value: ADDRESS.toLowerCase()},
                {name: 'amount', type: 'uint256', value: '5'}
            ]
        }]);
    });
});
