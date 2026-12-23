// Offline tests: fake Discord channel, local HTTP server for the images.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { Collection, REST } = require('discord.js');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imagebot-'));
const configFile = path.join(tmp, 'config.json');
const MIDJOURNEY = '936929561302675456';
let server, base;

// Point every require of config.json at a throwaway file, never the real one.
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
    return request.endsWith('config.json') ? configFile : resolve.call(this, request, ...rest);
};

before(async () => {
    server = http.createServer((req, res) => {
        res.statusCode = req.url.startsWith('/missing') ? 404 : 200;
        res.end(req.url);
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
});

function load(file, config) {
    fs.writeFileSync(configFile, JSON.stringify(config));
    for (const key of Object.keys(require.cache)) {
        if (!key.includes('node_modules')) delete require.cache[key];
    }
    return require(path.join(root, file));
}

const message = (files, { author = MIDJOURNEY, content = '- Image #1' } = {}) => ({
    author: { id: author },
    content,
    attachments: new Collection(files.map(([id, name, url = `/${id}`]) => [id, { id, name, url: base + url }])),
});

async function run(config, messages, fetch) {
    const replies = [];
    const command = load('commands/extract.js', config);
    await command.execute({
        options: { getInteger: () => null },
        deferReply: async () => {},
        editReply: async text => replies.push(text),
        channel: { messages: { fetch: fetch ?? (async () => new Collection(messages.map((m, i) => [String(i), m]))) } },
    });
    return replies;
}

const newDir = () => fs.mkdtempSync(path.join(tmp, 'out-'));

test('optional settings fall back to the documented defaults', async () => {
    const dir = newDir();
    const replies = await run({ DOWNLOAD_LOCATION: dir }, [
        message([['1', 'upscaled.png']]),
        message([['2', 'grid.png']], { content: 'a grid' }),
        message([['3', 'other-user.png']], { author: '1' }),
    ]);
    assert.deepEqual(fs.readdirSync(dir), ['upscaled.png']);
    assert.match(replies[0], /Saved 1 images/);
});

test('a relative download folder is resolved from the project and created', async () => {
    const dir = path.join(newDir(), 'nested');
    await run({ DOWNLOAD_LOCATION: path.relative(root, dir) }, [message([['1', 'a.png']])]);
    assert.deepEqual(fs.readdirSync(dir), ['a.png']);
});

test('the reply only counts images that were actually saved', async () => {
    const replies = await run({ DOWNLOAD_LOCATION: newDir() }, [
        message([['1', 'ok.png'], ['2', 'gone.png', '/missing']]),
    ]);
    assert.match(replies[0], /Saved 1 images/);
    assert.match(replies[0], /1 failed/);
});

test('attachments sharing a name do not overwrite each other', async () => {
    const dir = newDir();
    await run({ DOWNLOAD_LOCATION: dir }, [message([['1', 'image.png'], ['2', 'image.png']])]);
    assert.deepEqual(fs.readdirSync(dir).sort(), ['2-image.png', 'image.png']);
});

test('the user gets a reply when the command fails', async () => {
    const replies = await run({ DOWNLOAD_LOCATION: newDir() }, [], async () => {
        throw new Error('Missing Access');
    });
    assert.equal(replies.length, 1);
    assert.match(replies[0], /could not/i);
});

test('commands deploy when started from another folder', async () => {
    const put = REST.prototype.put;
    const cwd = process.cwd();
    let body;
    REST.prototype.put = async (route, options) => (body = options.body);
    try {
        process.chdir(tmp);
        await load('helpers/deployCommands.js', { TOKEN: 'fake', CLIENT_ID: '1', DOWNLOAD_LOCATION: tmp })();
    } finally {
        process.chdir(cwd);
        REST.prototype.put = put;
    }
    assert.equal(body[0].name, 'extract');
});
