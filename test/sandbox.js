// Shim das APIs do sandbox do GTM server usadas pelo modelo, para rodar o
// template.tpl fora do container.
const fs = require('fs');
const path = require('path');

const FILE = process.env.TEMPLATE || path.join(__dirname, '..', 'template.tpl');

function readSection(name) {
  const parts = fs.readFileSync(FILE, 'utf8').replace(/[\r\uFEFF]/g, '').split(/^___([A-Z_]+)___\s*$/m);
  return parts[parts.indexOf(name) + 1].trim();
}

// Promessa síncrona com o resultado combinado no teste.
function settled(failed, value) {
  return {
    then(ok, bad) {
      if (failed) return bad ? settled(false, bad(value)) : this;
      const next = ok(value);
      return next && next.then ? next : settled(false, next);
    },
    catch(bad) { return failed ? settled(false, bad(value)) : this; },
    get value() { return failed ? undefined : value; }
  };
}

function quiet(fn) {
  return (...args) => { try { return fn(...args); } catch (e) { return undefined; } };
}

function createSandbox(event = {}, request = {}) {
  const headers = Object.assign({ 'x-user-id': 'conta', 'x-container-identifier': 'abc', 'x-url-api': 'https://store.example.com', 'trace-id': 'rastro' }, request.headers);
  const out = { sent: [], writes: [], logs: [], success: 0, failure: 0 };
  const answer = request.answer || { statusCode: 200, headers: {}, body: '{}' };
  const api = {
    Firestore: { write: (address, fields, options) => { out.writes.push({ address, fields, options }); return settled(answer === 'fail', answer === 'fail' ? 'denied' : 'id-1'); } },
    JSON: { parse: quiet(JSON.parse), stringify: JSON.stringify },
    encodeUriComponent: quiet(encodeURIComponent),
    getAllEventData: () => JSON.parse(JSON.stringify(event)),
    getContainerVersion: () => ({ debugMode: !!request.preview, previewMode: !!request.preview }),
    getRequestHeader: (name) => headers[name],
    getTimestampMillis: () => 1750000000000,
    getType: (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v),
    logToConsole: (...line) => { out.logs.push(line); },
    makeString: String,
    sendHttpRequest: (url, options, body) => {
      out.sent.push({ url, method: options.method, headers: options.headers, body: body && JSON.parse(body) });
      return settled(answer === 'fail', answer === 'fail' ? { reason: 'timed_out' } : answer);
    }
  };
  return { api, out };
}

function execute(api, data) {
  const require_ = (name) => {
    if (!(name in api)) throw new Error('API fora do shim: ' + name);
    return api[name];
  };
  return new Function('require', 'data', readSection('SANDBOXED_JS_FOR_SERVER'))(require_, data);
}

function run(data, event, request) {
  const { api, out } = createSandbox(event, request);
  const result = execute(api, Object.assign({ gtmOnSuccess: () => { out.success += 1; }, gtmOnFailure: () => { out.failure += 1; } }, data));
  out.result = result && result.then ? result.value : result;
  return out;
}

module.exports = { run, execute, createSandbox, readSection };
