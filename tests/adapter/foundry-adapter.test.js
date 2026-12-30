import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment } from '../setup.js';
import {
    adapter,
    FoundryV13Adapter,
    FoundryV14Adapter,
    SocketlibModuleAdapter
} from '../../src/adapter/index.js';

describe('Foundry & Socketlib Adapters', () => {
    beforeEach(() => {
        resetMockEnvironment({ generation: 13 });
        adapter.socketlib.reset();
    });

    it('selects FoundryV13Adapter on generation 13 and formats draw options with rollMode', () => {
        resetMockEnvironment({ generation: 13 });
        adapter.init();
        assert.ok(adapter.foundry instanceof FoundryV13Adapter);
        assert.ok(!(adapter.foundry instanceof FoundryV14Adapter));

        const opts = adapter.buildDrawOptions({
            displayChat: true,
            messageMode: 'gmroll',
            bakanaContext: { caster: null },
            runMacros: true
        });
        assert.equal(opts.displayChat, true);
        assert.equal(opts.rollMode, 'gmroll');
        assert.equal('messageMode' in opts, false);
        assert.equal('bakanaContext' in opts, false);
        assert.equal('runMacros' in opts, false);
    });

    it('selects FoundryV14Adapter on generation 14 and normalizes rollMode into messageMode', () => {
        resetMockEnvironment({ generation: 14 });
        adapter.init();
        assert.ok(adapter.foundry instanceof FoundryV14Adapter);

        const opts = adapter.buildDrawOptions({
            displayChat: true,
            rollMode: 'blindroll',
            bakanaContext: { args: { test: 1 } },
            runMacros: false
        });
        assert.equal(opts.displayChat, true);
        assert.equal(opts.messageMode, 'blindroll');
        assert.equal('rollMode' in opts, false);
        assert.equal('bakanaContext' in opts, false);
        assert.equal('runMacros' in opts, false);
    });

    it('extracts TableResult labels and range formatting without accessing deprecated text', () => {
        adapter.init();
        const namedResult = { name: 'Fireball Surge', description: '<p>Ignored</p>', range: [7, 8] };
        assert.equal(adapter.getTableResultLabel(namedResult), 'Fireball Surge');
        assert.equal(adapter.getTableResultRangeLabel(namedResult), '7-8');

        const htmlDescResult = { name: '', description: '<p>You turn into a <b>potted plant</b>.</p>', range: [42, 42] };
        assert.equal(adapter.getTableResultLabel(htmlDescResult), 'You turn into a potted plant.');
        assert.equal(adapter.getTableResultRangeLabel(htmlDescResult), '42');
    });

    it('queues and binds socketlib handlers cleanly on register() and invokes executeAsGM()', async () => {
        const sock = new SocketlibModuleAdapter();
        let receivedArg = null;
        sock.registerHandler('demoAction', (val) => {
            receivedArg = val;
            return { ok: true, echoed: val };
        });

        assert.equal(sock.isReady, false);
        const registered = sock.register();
        assert.equal(registered, true);
        assert.equal(sock.isReady, true);

        const response = await sock.executeAsGM('demoAction', { count: 3 });
        assert.deepEqual(receivedArg, { count: 3 });
        assert.deepEqual(response, { ok: true, echoed: { count: 3 } });
    });
});
