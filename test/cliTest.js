const fs = require('fs');
const os = require('os');
const path = require('path');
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

const erc20 = new ethers.Interface(abi);
const encodeTransfer = value => erc20.encodeFunctionData('transfer', [TO, value]);

describe('cli', function () {
    this.timeout(20000);

    let node;
    let config;

    beforeEach(async () => {
        node = await fakeNode.start({from: FROM, to: TO});
        config = {url: node.url, fromAddress: FROM, fromAddressPK: PK, toAddress: TO, contractAddress: CONTRACT, abi};
    });

    afterEach(() => node.stop());

    async function runOk(args, ...rest) {
        const result = await run(args, rest.length ? rest[0] : config);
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
            expect(tx.gasPrice).to.equal(BigInt(GAS_PRICE));
            expect(tx.gasLimit).to.equal(210000n);
        });

        it('uses gasPrice and gasLimit from the config, including a gas price of 0', async () => {
            await runOk(['transferEth', '-m', '1'], {...config, gasPrice: 0, gasLimit: 21000});
            expect(node.sent[0].gasPrice).to.equal(0n);
            expect(node.sent[0].gasLimit).to.equal(21000n);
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
                expect(tx.gasPrice).to.equal(3n);
                expect(tx.gasLimit).to.equal(60000n);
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
            expect(ethers.Transaction.from(raw).data).to.equal(encodeTransfer('5'));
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
            const raw = await new ethers.Wallet(PK).signTransaction({type: 0, to: TO, value: 5, data: encodeTransfer('5')});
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

    it('getTx fails for an unknown transaction', async () => {
        node.methods.eth_getTransactionByHash = () => null;
        const {code, output} = await run(['getTx', '--hash', '0x' + 'ab'.repeat(32)], config);
        expect(code).to.equal(1);
        expect(output).to.include('not found');
    });

    describe('failures exit with 1', () => {
        it('reverted transaction', async () => {
            node.receipt.status = '0x0';
            const {code, output} = await run(['transferEth', '-m', '1'], config);
            expect(code).to.equal(1);
            expect(output).to.include('Transaction has been reverted by the EVM');
        });

        it('error returned by the node', async () => {
            delete node.methods.eth_sendRawTransaction;
            const {code, output} = await run(['transferEth', '-m', '1'], config);
            expect(code).to.equal(1);
            expect(output).to.include('eth_sendRawTransaction is not supported by the fake node');
        });

        it('missing recipient', async () => {
            const {code, output} = await run(['transferEth', '-m', '1'], {...config, toAddress: undefined});
            expect(code).to.equal(1);
            expect(output).to.include('to address is required');
            expect(node.sent).to.deep.equal([]);
        });

        ['http', 'ws'].forEach(scheme => {
            it(`node is down, ${scheme}`, async () => {
                const {code, output} = await run(['balanceOf'], {...config, url: `${scheme}://127.0.0.1:1`});
                expect(code).to.equal(1);
                expect(output).to.include('ECONNREFUSED');
            });
        });
    });

    it('pool asks for the requested part', async () => {
        node.methods.txpool_status = () => ({pending: '0x1'});
        expect(await runOk(['pool', '-c', 'status'])).to.include('"pending": "0x1"');
    });

    it('inspect derives public keys and address', async () => {
        const output = await runOk(['inspect', '-k', PK], undefined);
        expect(output).to.include('"compressedPublicKey": "0x034f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa"');
        expect(output).to.include(`"address": "${FROM}"`);
    });

    it('keystore shows the private key', async () => {
        const file = path.join(os.tmpdir(), `tw-eth-cli-keystore-${process.pid}.json`);
        fs.writeFileSync(file, ethers.encryptKeystoreJsonSync({address: FROM, privateKey: PK}, 'secret', {scrypt: {N: 2, r: 8, p: 1}}));
        try {
            expect(await runOk(['keystore', '-f', file, '-p', 'secret'], undefined)).to.include(PK);
        } finally {
            fs.unlinkSync(file);
        }
    });

    it('utils calls web3-utils', async () => {
        expect(await runOk(['utils', '-m', 'toWei', '-p', '1.1'], undefined)).to.include('data: "1100000000000000000"');
    });

    it('recover returns the address which signed', async () => {
        const signature = await new ethers.Wallet(PK).signMessage('hi');
        expect(await runOk(['recover', '-m', 'hi', '-s', signature], undefined)).to.include(`address : ${FROM}`);
    });

    it('recoverTx returns the address which signed', async () => {
        const raw = await new ethers.Wallet(PK).signTransaction({type: 0, chainId: 1337, to: TO, value: 5});
        const output = await runOk(['recoverTx', '-r', raw], {});
        expect(output).to.include(`address : ${FROM}`);
        expect(output).to.include('"chainId": 1337');
    });

    it('sign does not print the private key', async () => {
        const output = await runOk(['sign', '-m', 'hi', '-k', PK], {});
        expect(output).to.include('signature : {');
        expect(output).to.not.include(PK.slice(2));
    });
});
