const path = require('path');
const os = require('os');
const {expect} = require('chai');
const {mergeOptions, toSmallestUnit, fromSmallestUnit, parseAbi, resolvePath, resolveGasPrice} = require('../src/params');

describe('params', () => {
    describe('#toSmallestUnit()', () => {
        [
            ['1.1', 18, '1100000000000000000'],
            ['1000', 18, '1000000000000000000000'],
            ['123456.123456789012345678', 18, '123456123456789012345678'],
            ['0.000000000000000001', 18, '1'],
            ['.5', 6, '500000'],
            ['5.', 6, '5000000'],
            ['1.10', 1, '11'],
            ['7', 0, '7'],
            ['0', 18, '0'],
            [1.1, '18', '1100000000000000000']
        ].forEach(([money, decimals, expected]) => {
            it(`converts ${money} with ${decimals} decimals`, () => {
                expect(toSmallestUnit(money, decimals)).to.equal(expected);
            });
        });

        [undefined, null, ''].forEach(money => {
            it(`rejects missing money: ${JSON.stringify(money)}`, () => {
                expect(() => toSmallestUnit(money, 18)).to.throw('money is required');
            });
        });

        ['abc', '-1', '1e3', '0x10', '1,000', '.', '1.2.3'].forEach(money => {
            it(`rejects ${money}`, () => {
                expect(() => toSmallestUnit(money, 18)).to.throw('invalid money');
            });
        });

        it('rejects more decimal places than the token has', () => {
            expect(() => toSmallestUnit('1.123', 2)).to.throw('more than 2 decimal places');
        });
    });

    it('#fromSmallestUnit() shows whole numbers without a decimal point', () => {
        expect(fromSmallestUnit('5000000', 6)).to.equal('5');
        expect(fromSmallestUnit(123456123456789012345678n, 18)).to.equal('123456.123456789012345678');
        expect(fromSmallestUnit('7', '0')).to.equal('7');
    });

    describe('#parseAbi()', () => {
        it('parses JSON from the command line', () => {
            expect(parseAbi('[{"name":"a"}]')).to.deep.equal([{name: 'a'}]);
        });
        it('keeps the array or missing abi from the config', () => {
            const abi = [];
            expect(parseAbi(abi)).to.equal(abi);
            expect(parseAbi(undefined)).to.equal(undefined);
        });
        it('rejects anything else', () => {
            expect(() => parseAbi('nope')).to.throw('abi is not valid JSON');
            expect(() => parseAbi('{}')).to.throw('abi should be a JSON array');
        });
    });

    describe('#mergeOptions()', () => {
        it('prefers the command line over the config file', () => {
            const options = {from: 'a', pk: 'b', to: 'c', contract: 'd', method: 'e'};
            const config = {fromAddress: '1', fromAddressPK: '2', toAddress: '3', contractAddress: '4', method: '5'};
            const names = Object.keys(config);
            expect(mergeOptions(options, config, names)).to.deep.equal({
                fromAddress: 'a', fromAddressPK: 'b', toAddress: 'c', contractAddress: 'd', method: 'e'
            });
            expect(mergeOptions({}, config, names)).to.deep.equal(config);
        });
        it('accepts options with the same name as in the config', () => {
            expect(mergeOptions({fromAddress: 'a'}, {fromAddress: '1'}, ['fromAddress'])).to.deep.equal({fromAddress: 'a'});
        });
        it('returns only the requested parameters', () => {
            expect(mergeOptions({}, {url: 'u', password: 'p'}, ['url'])).to.deep.equal({url: 'u'});
        });
        it('falls back to the config for an empty option, but not for money', () => {
            const config = {method: 'm', money: '5'};
            expect(mergeOptions({method: '', money: ''}, config, ['method', 'money'])).to.deep.equal({method: 'm', money: ''});
        });
        it('parses the abi', () => {
            expect(mergeOptions({abi: '[]'}, {}, ['abi'])).to.deep.equal({abi: []});
        });
    });

    it('#resolvePath() handles relative, home and absolute paths', () => {
        const absolute = path.resolve('/a/b.js');
        expect(resolvePath('b.js')).to.equal(path.join(process.cwd(), 'b.js'));
        expect(resolvePath('~/b.js')).to.equal(path.join(os.homedir(), 'b.js'));
        expect(resolvePath(absolute)).to.equal(absolute);
        expect(resolvePath('~')).to.equal(os.homedir());
        expect(resolvePath('~other/b.js')).to.equal(path.join(process.cwd(), '~other/b.js'));
        expect(resolvePath('a/~/b.js')).to.equal(path.join(process.cwd(), 'a/~/b.js'));
    });

    it('#resolveGasPrice() only asks the node when nothing is configured', async () => {
        const client = {getGasPrice: async () => 7n};
        expect(await resolveGasPrice(client, undefined)).to.equal(7n);
        expect(await resolveGasPrice(client, 0)).to.equal(0);
        expect(await resolveGasPrice(client, 5)).to.equal(5);
    });
});
