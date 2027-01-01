import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const plugin = await import(pathToFileURL(base + '/index.js').href)
const mem = await import(pathToFileURL(base + '/memory.js').href)

function ev(seq, type, data) { return {seq, time:seq, type, data} }
function buildEvents() {
  const lines = [
    ['请记住：电脑只有 8 GB 内存', '好的，我会记住这个限制。'],
    ['帮我写一个周报开头', '本周完成了插件安装与验证。'],
    ['纠正：语音输入改用豆包', '已更新时间安排。'],
    ['继续检查 UI 文案', '已检查中文和英文文案。'],
    ['现在把预测接受键改一下', '可以改成空格键。'],
    ['还要处理提示消失的问题', '先检查输入和缓存。'],
  ]
  let seq = 0
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const turn = i + 1
    out.push(ev(seq++, 'turn/start', {turn}))
    out.push(ev(seq++, 'user/message', {turn, source:{kind:'user'}, content:[{type:'text', text:lines[i][0]}]}))
    out.push(ev(seq++, 'assistant/message', {turn, step:1, message:{source:{kind:'model', provider:'deepseek-official', model:'deepseek-v4.1-flash'}, content:[{type:'text', text:lines[i][1]}]}}))
    out.push(ev(seq++, 'turn/end', {turn, reason:{kind:'completed'}}))
  }
  return out
}

const manifest = JSON.parse(fs.readFileSync(base + '/package.json', 'utf8'))
const indexSrc = fs.readFileSync(base + '/index.js', 'utf8')
assert.equal(manifest.version, '2.1.0')
assert.ok(manifest.description.includes('Space'))
assert.equal(manifest.name, '@langshubushu/dsh-predict')
assert.equal(manifest.license, 'MIT')
assert.equal(manifest.private, undefined)
assert.equal(manifest.repository.url, 'https://github.com/langshubushu/dsh-predict.git')
assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
assert.ok(manifest.files.includes('assets/**'))
for (const f of ['LICENSE', 'CHANGELOG.md', 'README.zh-CN.md', 'assets/icon-180.png']) {
  assert.ok(fs.existsSync(base + '/' + f), f + ' is missing')
}
if (fs.existsSync(base + '/PUBLISHING.md')) {
  for (const f of ['contrib/awesome-dsh-plugin/langshubushu__dsh-predict.yml', 'PUBLISHING.md']) {
    assert.ok(fs.existsSync(base + '/' + f), f + ' is missing')
  }
}
const png = fs.readFileSync(base + '/assets/icon-180.png')
assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
assert.equal(png.readUInt32BE(16), 180)
assert.equal(png.readUInt32BE(20), 180)
assert.ok(fs.readFileSync(base + '/cordis.patch.yml', 'utf8').includes(manifest.name))
for (const f of ['client.js', 'README.md', 'README.zh-CN.md', 'package.json', 'locale/zh.json', 'locale/en.json']) {
  const text = fs.readFileSync(base + '/' + f, 'utf8')
  assert.ok(!text.includes('Tab'), f + ' still mentions Tab')
}
assert.equal(plugin.clean('/review 这个改动'), '/review 这个改动')
assert.equal(plugin.clean('我的密码是 hunter2'), '')
const nextPrompt = '下一步就准备上传到GitHub，然后帮我上架到DSH market'
assert.equal(plugin.clean(nextPrompt), nextPrompt)
const requestPrompt = '帮我上传到 GitHub，然后上架到 DSH Market'
assert.equal(plugin.clean(requestPrompt), requestPrompt)
assert.equal(plugin.clean('我授权上传到 GitHub'), '')
assert.equal(typeof plugin.selectPrediction, 'function')
const rows = [
  {user:'先帮我选一个主题', answer:'主题：让 AI 帮你把重复工作自动化。新手自己就能上手做出成果，不用懂代码。'},
]
assert.equal(plugin.selectPrediction('{"next":"就用这个主题，帮我列一份提纲。"}', rows), '就用这个主题，帮我列一份提纲。')
assert.equal(plugin.selectPrediction('{"next":"帮我列提纲","kind":"optimize","quote":"新手自己就能上手做出成果","improve":"既然新手能上手，能只演示两个步骤吗？"}', rows), '帮我列提纲')
assert.equal(plugin.selectPrediction('{"next":"帮我列提纲","kind":"verify","quote":"新手自己就能上手做出成果","improve":"这个结论有实际演示验证过吗？"}', rows), '这个结论有实际演示验证过吗？')
assert.equal(plugin.selectPrediction('{"next":"帮我列提纲","kind":"verify","quote":"不存在于答案的引文","improve":"能核实这一点吗？"}', rows), '帮我列提纲')
assert.equal(plugin.selectPrediction('{"next":""}', rows), '')
assert.equal(plugin.selectPrediction('plain fallback line.', rows), 'plain fallback line.')
assert.equal(plugin.selectPrediction('{"next":"帮我列提纲"', rows), '')
assert.equal(plugin.selectPrediction('{"next":"帮我列提纲"}', [{user:'谢谢，不用了', answer:'好的'}]), '')
assert.ok(!indexSrc.includes('任务已结束或只待授权时只输出 NONE'))
assert.ok(indexSrc.includes('上传到 GitHub'))

const events = buildEvents()
const session = {id:'s1', seq:events.length, header:{origin:'main'}, readEvents:async (from, to) => events.slice(from, to)}
const reader = mem.createReader()
const signal = new AbortController().signal
const state = await reader(session, signal)
const long = mem.buildContext(state, true)
const short = mem.buildContext(state, false)
assert.ok(long && short)
assert.ok(long.json.length <= mem.MAX_JSON)
assert.ok(long.turns.includes(1) && long.turns.includes(6))
assert.ok(short.turns.includes(6) && !short.turns.includes(1))
assert.equal(short.count, 4)
assert.equal(JSON.parse(long.json).length, long.turns.length)

const pEvents = [
  ev(0, 'turn/start', {turn:1}),
  ev(1, 'user/message', {turn:1, source:{kind:'user'}, content:[{type:'text', text:'api_key=abc123456'}]}),
  ev(2, 'assistant/message', {turn:1, step:1, message:{source:{kind:'model', provider:'p', model:'m'}, content:[{type:'text', text:'收到'}]}}),
  ev(3, 'turn/end', {turn:1, reason:{kind:'completed'}}),
]
const pSession = {id:'p', seq:pEvents.length, header:{origin:'main'}, readEvents:async (from, to) => pEvents.slice(from, to)}
const pState = await mem.createReader()(pSession, signal)
assert.equal(mem.buildContext(pState, true).private, true)

let calls = []
const paged = {seq:300, inheritedEventCount:0, readEvents:async (from, to) => {
  calls.push([from, to])
  const a = []
  for (let i = from; i < to; i++) a.push(ev(i, 'turn/end', {turn:i, reason:{kind:'completed'}}))
  return a
}}
const pagedReader = mem.createReader()
await pagedReader(paged, signal)
assert.deepEqual(calls, [[0,256], [256,300]])
calls = []
paged.seq = 301
await pagedReader(paged, signal)
assert.deepEqual(calls, [[300,301]])

function addTurn(h, turn, user, answer) {
  const s = h.events.length
  h.events.push(ev(s, 'turn/start', {turn}))
  h.events.push(ev(s+1, 'user/message', {turn, source:{kind:'user'}, content:[{type:'text', text:user}]}))
  h.events.push(ev(s+2, 'assistant/message', {turn, step:1, message:{source:{kind:'model', provider:'deepseek-official', model:'deepseek-v4.1-flash'}, content:[{type:'text', text:answer}]}}))
  h.events.push(ev(s+3, 'turn/end', {turn, reason:{kind:'completed'}}))
  h.agent.session.seq = h.events.length
}
function makeHarness(initial = buildEvents(), opts = {}) {
  const events = initial.slice()
  const agent = {status: opts.status || 'idle', session:{id:'s1', seq:events.length, header:{origin:'main'}, readEvents:async (from, to) => events.slice(from, to)}}
  let handler
  let prepareCalls = 0
  const ctx = {
    effect(fn) { fn(); return () => {} },
    agents: new Map([['s1', agent]]),
    connection:{rpc:{handle(channel, h) { handler = h; return () => {} }}},
    llm:{async prepareCall(config, sig, configure) {
      prepareCalls++
      const controls = configure({}, {reasoning:{efforts:[{id:'high'}, {id:'off'}]}})
      return {config:{...config, ...controls}, stream: async function* () {
        yield {type:'text-delta', text: opts.reply || '请帮我核对 /review 的输出'}
        yield {type:'finish', reason:{kind:'stop'}}
      }}
    }},
  }
  plugin.apply(ctx)
  return {
    events, agent,
    get prepareCalls() { return prepareCalls },
    call(method, sig, peer, id) {
      return handler(method, id === undefined ? 's1' : id, sig || new AbortController().signal, peer || {principal:{kind:'owner'}})
    },
  }
}

const h = makeHarness()
const peek0 = await h.call('peek-next')
assert.equal(peek0.ok, true)
assert.equal(peek0.value.status, 'empty')
assert.equal(h.prepareCalls, 0)
const n1 = await h.call('next')
assert.equal(n1.value.status, 'ready')
assert.equal(h.prepareCalls, 1)
assert.equal(n1.value.turns.length, 6)
const p1 = await h.call('peek-next')
assert.equal(p1.value.status, 'ready')
assert.equal(p1.value.text, n1.value.text)
assert.equal(h.prepareCalls, 1)
const pr0 = await h.call('peek-recent')
assert.equal(pr0.value.status, 'empty')
assert.equal(h.prepareCalls, 1)
const r1 = await h.call('recent')
assert.equal(r1.value.status, 'ready')
assert.equal(h.prepareCalls, 2)
const pr1 = await h.call('peek-recent')
assert.equal(pr1.value.status, 'ready')
assert.equal(pr1.value.text, r1.value.text)
assert.equal(h.prepareCalls, 2)
assert.equal((await h.call('next')).value.text, n1.value.text)
assert.equal(h.prepareCalls, 2)
addTurn(h, 7, '新的一轮问题', '新的一轮回答')
const stale = await h.call('peek-next')
assert.equal(stale.value.status, 'empty')
assert.equal(h.prepareCalls, 2)
assert.equal((await h.call('next')).value.status, 'ready')
assert.equal(h.prepareCalls, 3)
assert.equal((await h.call('peek-recent')).value.status, 'empty')
assert.equal((await h.call('other')).ok, false)
assert.equal((await h.call('next', undefined, {principal:{kind:'guest'}})).ok, false)
h.agent.status = 'running'
assert.equal((await h.call('peek-next')).value.status, 'busy')
assert.equal(h.prepareCalls, 3)
h.agent.status = 'idle'
const hp = makeHarness(pEvents)
assert.equal((await hp.call('peek-next')).value.status, 'private')
assert.equal(hp.prepareCalls, 0)

const clientSrc = fs.readFileSync(base + '/client.js', 'utf8')
assert.ok(clientSrc.includes('asked ? 20 : 120'))
assert.ok(!clientSrc.includes('420'))
assert.ok(clientSrc.includes("e.code === 'Space'"))
assert.ok(clientSrc.includes("document.addEventListener('visibilitychange'"))
assert.ok(clientSrc.includes('readCached'))
assert.ok(clientSrc.includes('peekKey'))
assert.ok(clientSrc.includes('ignoredSessions'))
assert.ok(clientSrc.includes('useEffect(() => () => stopWaiting(), [])'))
assert.ok(!clientSrc.includes("e.key !== 'Tab'"))
let loaded
vm.runInNewContext(clientSrc, {window:{__ModuleLoader__:{load(mod) { loaded = mod }}}})
assert.equal(loaded.id, manifest.name)
function makeReact(preseed) {
  const hooks = {index:0, states:new Map(), refs:new Map(), us:0}
  return {hooks, React:{
    createElement(type, props, ...children) { return {type, props:props || {}, children:children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false)} },
    useState(initial) {
      const i = hooks.index++
      const n = hooks.us++
      if (n === 2 && preseed) hooks.states.set(i, preseed)
      if (!hooks.states.has(i)) hooks.states.set(i, typeof initial === 'function' ? initial() : initial)
      return [hooks.states.get(i), v => { hooks.states.set(i, typeof v === 'function' ? v(hooks.states.get(i)) : v) }]
    },
    useRef(initial) { const i = hooks.index++; if (!hooks.refs.has(i)) hooks.refs.set(i, {current:initial}); return hooks.refs.get(i) },
    useEffect(fn, deps) { hooks.index++ },
    useSyncExternalStore(sub, get) { hooks.index++; return get() },
  }}
}
const rpcCalls = []
function renderFor(active, preseed) {
  const fake = makeReact(preseed)
  const mod = loaded.factory(() => fake.React)
  const localeState = {active, revision:0}
  const dicts = {}
  const injects = []
  let registered
  const ctx = {
    effect(fn) { return fn() },
    locale:{
      register(ns, d) { dicts[ns] = d; return () => {} },
      bind(ns) { return (key, params) => {
        const d = dicts[ns]?.[localeState.active] || dicts[ns]?.en || {}
        let v = d[key] ?? key
        if (params) for (const [k, val] of Object.entries(params)) v = v.split('{' + k + '}').join(String(val))
        return v
      } },
      subscribe(fn) { return () => {} },
      getSnapshot() { return localeState },
    },
    slots:{
      inject(slot, fn) { injects.push(slot); return fn() },
      register(opts, Comp) { registered = {opts, Comp}; return () => {} },
    },
    sessions:{},
    connection:{rpc:{call:async (...a) => { rpcCalls.push(a); return {ok:true, value:{}} }}},
    conversation:{},
  }
  mod.apply(ctx)
  const props = registered.opts.inject('s1')
  const session = {sessionId:'s1', running:false, subagent:false, removed:false, blank:false, promptError:false, lastAgentError:false, awaitingFirstTurn:false}
  const input = {phase:'plain', draft:'', attachmentIds:[], occurrences:[], queue:[], draftRev:0}
  const dockElement = registered.Comp({...props, session, input})
  const tree = dockElement.type(dockElement.props)
  return {tree, dicts, injects, registered, mod, props, session, input, localeState}
}
function collect(node, out = []) {
  if (node === null || node === undefined || typeof node === 'boolean') return out
  if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out }
  if (Array.isArray(node)) { for (const n of node) collect(n, out); return out }
  if (node.type && typeof node.type === 'function') return out
  if (node.children) for (const c of node.children) collect(c, out)
  return out
}
function nodes(node, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) { for (const n of node) nodes(n, out); return out }
  out.push(node)
  if (node.children) for (const c of node.children) nodes(c, out)
  return out
}
assert.ok(!clientSrc.includes('conversation.input.placeholder'))
assert.ok(!clientSrc.includes('showGhost'))
const zh = renderFor('zh')
const dict = zh.dicts['local.dsh-predict']
assert.ok(dict && dict.zh && dict.en)
assert.deepEqual(Object.keys(dict.zh).sort(), Object.keys(dict.en).sort())
assert.equal(dict.zh['key.accept'], '空格')
assert.equal(dict.en['key.accept'], 'Space')
assert.ok(dict.zh.acceptLabel.includes('按空格填入'))
assert.ok(dict.zh['live.ready'].includes('按空格填入'))
assert.ok(dict.zh.acceptTitle.includes('按空格接受'))
assert.ok(dict.en.acceptLabel.includes('Press Space to fill'))
assert.ok(dict.en['live.ready'].includes('Press Space to fill'))
assert.ok(dict.en.acceptTitle.includes('Press Space'))
assert.deepEqual(zh.injects, ['conversation.input.dock'])
assert.ok(zh.mod.inject.includes('locale'))
assert.equal(zh.registered.opts.name, 'conversation.input.dock')
assert.equal(zh.registered.opts.id, 'local-dsh-predict')
assert.equal(zh.registered.opts.order, 90)
const zhText = collect(zh.tree).join('|')
assert.ok(zhText.includes('预测下一句'))
assert.ok(zhText.includes('可能计费 · 用上一轮模型'))
assert.ok(zhText.includes('长对话'))
assert.ok(!zhText.includes('Tab'))
assert.ok(!collect(zh.tree).some(t => t.includes('↳')))
const zhButtons = nodes(zh.tree).filter(n => n.type === 'button')
assert.equal(zhButtons.length, 3)
const zhMode = zhButtons.find(n => n.props['aria-pressed'] === undefined && n.props.disabled === false && !n.props.title)
assert.ok(zhButtons.some(n => collect(n).join('').includes('长对话')))
const zhAuto = zhButtons.find(n => n.props['aria-pressed'] !== undefined)
assert.equal(zhAuto.props['aria-pressed'], true)
assert.equal(zhAuto.props['aria-label'], dict.zh.autoAriaOn)
const zhStatus = nodes(zh.tree).find(n => n.props?.role === 'status')
assert.ok(zhStatus)
assert.equal(zhStatus.props['aria-live'], 'polite')
assert.equal(collect(zhStatus).join(''), '')
const en = renderFor('en')
const enText = collect(en.tree).join('|')
assert.ok(enText.includes('Predict next prompt'))
assert.ok(enText.includes('May incur charges · uses last model'))
assert.ok(enText.includes('Long chat'))
assert.ok(!enText.includes('预测'))
const enAuto = nodes(en.tree).filter(n => n.type === 'button').find(n => n.props['aria-pressed'] !== undefined)
assert.equal(enAuto.props['aria-label'], en.dicts['local.dsh-predict'].en.autoAriaOn)

const longText = '请帮我把这段很长的安排整理成三个步骤，并注明每一步要检查的文件和命令，再给我一个可以直接发给同事的简短版本，最后列出还需要我确认的地方。'
const readyZh = renderFor('zh', {status:'ready', text:longText, reason:''})
const readyTreeText = collect(readyZh.tree).join('|')
assert.ok(readyTreeText.includes('↳ ' + longText))
assert.ok(!readyTreeText.includes('Tab'))
const readyButtons = nodes(readyZh.tree).filter(n => n.type === 'button')
assert.equal(readyButtons.filter(n => collect(n).join('').startsWith('↳ ')).length, 1)
const mainButton = readyButtons.find(n => collect(n).join('').startsWith('↳ '))
assert.equal(mainButton.props.style.whiteSpace, 'normal')
assert.equal(mainButton.props.style.overflowWrap, 'anywhere')
assert.equal(mainButton.props.style.textOverflow, undefined)
assert.equal(mainButton.props['aria-label'], '建议：' + longText + '。按空格填入，按 Esc 忽略。')
assert.ok(mainButton.props.title.includes('按空格接受建议'))
const kbd = nodes(readyZh.tree).find(n => n.type === 'kbd')
assert.ok(kbd)
assert.equal(collect(kbd).join(''), '空格')
const ignore = readyButtons.find(n => n.props['aria-keyshortcuts'] === 'Escape')
assert.ok(ignore)
assert.equal(ignore.props['aria-label'], '忽略建议（Esc）')
assert.equal(collect(ignore).join(''), '忽略')
const readyStatus = nodes(readyZh.tree).find(n => n.props?.role === 'status')
assert.ok(collect(readyStatus).join('').includes('已生成建议：' + longText + '。按空格填入，按 Esc 忽略。'))
const readyEn = renderFor('en', {status:'ready', text:longText, reason:''})
const readyEnKbd = nodes(readyEn.tree).find(n => n.type === 'kbd')
assert.ok(readyEnKbd)
assert.equal(collect(readyEnKbd).join(''), 'Space')
const readyEnMain = nodes(readyEn.tree).filter(n => n.type === 'button').find(n => collect(n).join('').startsWith('↳ '))
assert.equal(readyEnMain.props['aria-label'], 'Suggestion: ' + longText + '. Press Space to fill, Esc to ignore.')
assert.ok(readyEnMain.props.title.includes('Press Space'))
const readyEnStatus = nodes(readyEn.tree).find(n => n.props?.role === 'status')
assert.ok(collect(readyEnStatus).join('').includes('Press Space to fill, Esc to ignore.'))
const failedEn = renderFor('en', {status:'failed', text:'', reason:'model'})
const failedText = collect(failedEn.tree).join('|')
assert.ok(failedText.includes('Prediction failed: model returned no usable result. Click to retry'))
const failedMain = nodes(failedEn.tree).filter(n => n.type === 'button').find(n => n.props.title === 'Click to predict the next prompt again')
assert.ok(failedMain)
assert.equal(failedMain.props.disabled, false)
const failedStatus = nodes(failedEn.tree).find(n => n.props?.role === 'status')
assert.ok(collect(failedStatus).join('').includes('Prediction failed: model returned no usable result. Click to retry.'))
const loading = renderFor('zh', {status:'loading', text:'', reason:''})
const loadingMain = nodes(loading.tree).filter(n => n.type === 'button')[0]
assert.equal(loadingMain.props.disabled, true)
assert.equal(collect(loadingMain).join(''), '✦ 预测中…')
rpcCalls.length = 0
await zh.props.predict(undefined, true)
await zh.props.predict(undefined, false)
await zh.props.readCached(undefined, true)
await zh.props.readCached(undefined, false)
assert.deepEqual(rpcCalls.map(c => [c[0], c[1], c[2]]), [
  ['/local-dsh-predict', 'next', 's1'],
  ['/local-dsh-predict', 'recent', 's1'],
  ['/local-dsh-predict', 'peek-next', 's1'],
  ['/local-dsh-predict', 'peek-recent', 's1'],
])
console.log('all v2 host and client checks passed')
