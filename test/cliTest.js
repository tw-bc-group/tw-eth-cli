const {expect} = require('chai');
const ethers = require('ethers');
const {run} = require('./helpers/cli');
const fakeNode = require('./helpers/fakeNode');

// throwaway key, only used against the fake node
const PK = '0x' + '11'.repeat(32);
const FROM = '0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A';
const TO = '0x' + '22'.repeat(20);
const CONTRACT = '0x' + '33'.repeat(20);
const {abi, GAS_PRICE} = fakeNode;

const erc20 = new ethers.utils.Interface(abi);
const encodeTransfer = value => erc20.functions.transfer.encode([TO, value]);

describe('cli', function () {
    this.timeout(20000);

    let node;
    let config;

    beforeEach(async () => {
        node = await fakeNode.start({from: FROM, to: TO});
        config = {url: node.url, fromAddress: FROM, fromAddressPK: PK, toAddress: TO, contractAddress: CONTRACT, abi};
    });

    afterEach(() => node.stop());

    async function runOk(args, cfg = config) {
        const result = await run(args, cfg);
        expect(result.code, result.output).to.equal(0);
        return result.output;
    }

    describe('transferEth', () => {
        it('sends the exact amount, without data, at the gas price of the node', async () => {
            await runOk(['transferEth', '-m', '1.1']);
            expect(node.sent).to.have.lengthOf(1);
            const [tx] = node.sent;
            expect(tx.from).to.equal(FROM);
            expect(tx.to).to.equal(TO);
            expect(tx.value.toString()).to.equal('1100000000000000000');
            expect(tx.data).to.equal('0x');
            expect(tx.gasPrice.toNumber()).to.equal(GAS_PRICE);
            expect(tx.gasLimit.toNumber()).to.equal(210000);
        });

        it('uses gasPrice and gasLimit from the config, including a gas price of 0', async () => {
            await runOk(['transferEth', '-m', '1'], {...config, gasPrice: 0, gasLimit: 21000});
            expect(node.sent[0].gasPrice.toNumber()).to.equal(0);
            expect(node.sent[0].gasLimit.toNumber()).to.equal(21000);
            expect(node.calls).to.not.include('eth_gasPrice');
        });
    });

    ['transferEth', 'transferEthWithPassword', 'transfer', 'transferWithPassword'].forEach(command => {
        it(`${command} sends nothing and unlocks nothing without money`, async () => {
            const {code, output} = await run([command], config);
            expect(code).to.equal(1);
            expect(output).to.include('Error: money is required');
            expect(node.sent).to.deep.equal([]);
            expect(node.calls).to.not.include('personal_unlockAccount');
        });
    });

    it('transferEthWithPassword sends the exact amount without data', async () => {
        await runOk(['transferEthWithPassword', '-m', '1.1', '-p', 'x']);
        expect(node.sent).to.have.lengthOf(1);
        expect(BigInt(node.sent[0].value).toString()).to.equal('1100000000000000000');
        expect(node.sent[0]).to.not.have.property('data');
        expect(Number(node.sent[0].gasPrice)).to.equal(GAS_PRICE);
    });

    describe('transfer', () => {
        [['1.1', '1100000000000000000'], ['1000', '1000000000000000000000']].forEach(([money, value]) => {
            it(`sends exactly ${money} tokens`, async () => {
                await runOk(['transfer', '-m', money], {...config, gasPrice: 3, gasLimit: 60000});
                expect(node.sent).to.have.lengthOf(1);
                const [tx] = node.sent;
                expect(tx.to).to.equal(CONTRACT);
                expect(tx.data).to.equal(encodeTransfer(value));
                expect(tx.gasPrice.toNumber()).to.equal(3);
                expect(tx.gasLimit.toNumber()).to.equal(60000);
            });
        });
    });

    it('transferWithPassword scales the amount once', async () => {
        await runOk(['transferWithPassword', '-m', '1.1', '-p', 'x']);
        expect(node.sent).to.have.lengthOf(1);
        expect(node.sent[0].data).to.equal(encodeTransfer('1100000000000000000'));
        expect(Number(node.sent[0].gasPrice)).to.equal(GAS_PRICE);
    });

    describe('contract commands accept contract, key and abi on the command line', () => {
        const options = ['-c', CONTRACT, '-a', JSON.stringify(abi)];

        it('callContract', async () => {
            await runOk(['callContract', '-f', FROM, '-k', PK, ...options, '-m', 'transfer', '-p', `${TO},5`], {url: node.url});
            expect(node.sent[0].from).to.equal(FROM);
            expect(node.sent[0].to).to.equal(CONTRACT);
            expect(node.sent[0].data).to.equal(encodeTransfer('5'));
        });

        it('signRawTx signs without sending', async () => {
            const output = await runOk(['signRawTx', '-f', FROM, '-k', PK, ...options, '-m', 'transfer', '-p', `${TO},5`], {url: node.url});
            const raw = output.match(/"rawTransaction": "(0x[0-9a-f]+)"/)[1];
            expect(ethers.utils.parseTransaction(raw).data).to.equal(encodeTransfer('5'));
            expect(node.sent).to.deep.equal([]);
        });

        it('callContractReturnValue', async () => {
            const output = await runOk(['callContractReturnValue', '-f', FROM, ...options, '-m', 'symbol'], {url: node.url});
            expect(output).to.include('data: "TKN"');
        });
    });

    it('balanceOf shows ETH and token balance', async () => {
        const output = await runOk(['balanceOf']);
        expect(output).to.include('eth.getBalance : 2');
        expect(output).to.include('symbol:TKN, balance:5');
    });

    describe('without abi', () => {
        it('decode shows the transaction', async () => {
            const raw = await new ethers.Wallet(PK).sign({to: TO, value: 5, data: encodeTransfer('5')});
            const output = await runOk(['decode', '-r', raw], {});
            expect(output).to.include(FROM);
            expect(output).to.not.include('decoded data');
            const withAbi = await runOk(['decode', '-r', raw, '-a', JSON.stringify(abi)], {});
            expect(withAbi).to.include('"name": "transfer"');
        });

        it('getTx shows the transaction and receipt', async () => {
            const output = await runOk(['getTx', '--hash', '0x' + 'ab'.repeat(32)], {url: node.url});
            expect(output).to.include('receipt : {');
        });
    });

    describe('getBlockTxs', () => {
        const count = output => output.split('receipt : {').length - 1;

        it('ignores the case of the filter address', async () => {
            expect(count(await runOk(['getBlockTxs', '-s', '9', '-e', '10', '-f', FROM.toLowerCase()], {url: node.url}))).to.equal(2);
        });

        it('skips other addresses', async () => {
            expect(count(await runOk(['getBlockTxs', '-s', '9', '-e', '10', '-f', CONTRACT], {url: node.url}))).to.equal(0);
        });
    });

    it('sign does not print the private key', async () => {
        const output = await runOk(['sign', '-m', 'hi', '-k', PK], {});
        expect(output).to.include('signature : {');
        expect(output).to.not.include(PK.slice(2));
    });
});
