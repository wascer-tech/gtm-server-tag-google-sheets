// node test/run.js
const assert = require('assert');
const { run, execute, createSandbox, readSection } = require('./sandbox');

const ON = { type: 'add', spreadsheetName: 'Pedidos', rows: 'A1:Z1', useOptimisticScenario: false, logType: 'debug', dataList: [{ value: 'T1' }, { value: 10 }, { value: '' }] };
const set = (more) => Object.assign({}, ON, more);

const tests = {
  'nova linha no formato que a API espera': () => {
    const { url, method, headers, body } = run(ON).sent[0];
    assert.deepStrictEqual([url, method], ['https://api.wascer.com/google-sheets/proxy', 'POST']);
    assert.deepStrictEqual(headers, { 'Content-Type': 'application/json', 'x-user-id': 'conta', 'x-container-identifier': 'abc' });
    assert.deepStrictEqual(body, { spreadsheetName: 'Pedidos', range: 'A1%3AZ1', type: 'add', values: [['T1', 10, '']] });
  },
  'atualizar células vai como edição': () => {
    assert.strictEqual(run(set({ type: 'update' })).sent[0].body.type, 'edit');
  },
  'nome da aba entra no intervalo, inclusive com aspas': () => {
    const range = (sheetName) => decodeURIComponent(run(set({ sheetName })).sent[0].body.range);
    assert.deepStrictEqual([range('Vendas 2026'), range("Loja d'Ana")], ["'Vendas 2026'!A1:Z1", "'Loja d''Ana'!A1:Z1"]);
  },
  'sem células manda a linha vazia': () => {
    assert.deepStrictEqual(run(set({ dataList: undefined })).sent[0].body.values, [[]]);
  },
  'resposta decide se a tag deu certo': () => {
    const end = (answer, more) => { const r = run(set(more), {}, { answer }); return [r.success, r.failure]; };
    assert.deepStrictEqual([end({ statusCode: 200 }), end({ statusCode: 400 }), end('fail')], [[1, 0], [0, 1], [0, 1]]);
    for (const on of [true, 'true']) assert.deepStrictEqual(end({ statusCode: 400 }, { useOptimisticScenario: on }), [1, 0]);
  },
  'log segue a opção escolhida': () => {
    const lines = (logType, preview) => run(set({ logType }), {}, { preview }).logs.length;
    assert.deepStrictEqual([lines('debug', false), lines('debug', true), lines('always', false), lines('no', true)], [0, 2, 2, 0]);
  }
};

// Roda também os cenários do bloco ___TESTS___, os mesmos do editor do GTM.
const [scenarios, setup] = readSection('TESTS').split(/^setup: \|-$/m);
const dedent = (text) => text.replace(/^ {2,4}/gm, '');
scenarios.split(/^- name: /m).slice(1).forEach((block) => {
  tests['GTM: ' + block.split('\n')[0]] = () => {
    const { api, out } = createSandbox();
    const calls = {};
    const mock = (key, value) => { api[key] = typeof value === 'function' ? value : () => value; };
    const mockObject = (key, value) => { api[key] = value; };
    const spied = () => Object.fromEntries(Object.entries(api).map(([key, fn]) => [key,
      typeof fn === 'function' ? (...a) => { calls[key] = (calls[key] || 0) + 1; return fn(...a); } : fn]));
    const times = (key) => ({ gtmOnSuccess: out.success, gtmOnFailure: out.failure }[key] ?? calls[key] ?? 0);
    const assertThat = (v) => ({ isEqualTo: (x) => assert.deepStrictEqual(v, x), isUndefined: () => assert.strictEqual(v, undefined) });
    const assertApi = (key) => ({ wasCalled: () => assert(times(key), key + ' não foi chamado'), wasNotCalled: () => assert(!times(key), key + ' foi chamado') });
    const runCode = (data) => execute(spied(), Object.assign({ gtmOnSuccess: () => { out.success += 1; }, gtmOnFailure: () => { out.failure += 1; } }, data));
    new Function('mock', 'mockObject', 'runCode', 'assertThat', 'assertApi', 'require', dedent(setup) + '\n' + dedent(block.split('code: |-')[1]))(
      mock, mockObject, runCode, assertThat, assertApi, (key) => api[key]);
  };
});

let failed = 0;
for (const [name, test] of Object.entries(tests)) {
  try { test(); console.log('ok    ' + name); } catch (e) { failed += 1; console.log('FALHA ' + name + '\n      ' + e.message); }
}
console.log(`${Object.keys(tests).length - failed} de ${Object.keys(tests).length}`);
process.exit(failed ? 1 : 0);
