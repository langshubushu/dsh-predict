// All offsets are DSH Session.seq offsets, not message ids. No transcript cache on disk.
export const sensitive = /(?:\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-)[\w-]{8,}|\bBearer\s+\S+|-----BEGIN [^-]*PRIVATE KEY|(?:api[-_ ]?key|password|secret|token|密码|密钥|验证码)\s*["']?\s*[:=：是]\s*\S+)/i
const reset = /^(?:我们|请|现在|好[的啊]?[，, ]*)*(?:换(?:一)?个(?:话题|任务)|另起(?:话题|任务)|忽略之前的对话|忘记前面的内容|开始(?:一?个)?新(?:话题|任务)|(?:新话题|新任务|下一个任务)(?=[：:，,。！\s]|$)|new (?:topic|task)\b|forget (?:the )?(?:earlier|previous) conversation\b)/iu
const pin = /(?:记住[：:]|请记住|始终遵守|长期要求|remember[: ])/iu
const correct = /(?:纠正|更正|改[成为用]|取消|作废|别再|不再|先别|不能|不要|不得|只[用能要]|必须|保留|以后|最终决定|决定用|以后都|instead|must|do not|never|only use|correction)/iu
const goal = /(?:目标|需求|要求|交付|偏好|预算|我想|希望|打算|goal|objective|prefer|budget)/iu
const pending = /(?:还[差需没]|未完成|未验证|待[办定确认测试]|下一步|暂未|尚未|没做|阻塞|pending|remaining|not yet|todo)/iu
const maxTurns = 512
export const MAX_JSON = 7200
const clip = (s,n) => s.length <= n ? s : s.slice(0,Math.ceil(n*.6)-1)+'…'+s.slice(-Math.floor(n*.4))
const sentences = s => s.split(/(?<=[。！？；\n])|(?<=[.!?])\s+/u).map(t=>t.trim()).filter(Boolean)
function excerpt(s,n,re) {
  if (s.length <= n) return s
  const important = sentences(s).filter(t=>re.test(t)).slice(-3).join(' ')
  if (!important || s.slice(-Math.floor(n*.4)).includes(important)) return clip(s,n)
  const mid = clip(important,Math.floor(n*.5))
  const room = n-mid.length-2
  return s.slice(0,Math.ceil(room*.6))+'…'+mid+'…'+s.slice(-Math.floor(room*.4))
}
function rawText(msg) {
  return (msg?.content ?? []).filter(b=>b.type==='text' && typeof b.text==='string')
    .map(b=>b.text).join('\n')
}
function body(msg,raw=rawText(msg)) {
  if (sensitive.test(raw)) return null
  return raw.replace(/```[\s\S]*?(?:```|$)/g,' [代码] ').replace(/[ \t]+/g,' ').trim()
}
function fresh(start) { return {start,cursor:start,turns:[],anchors:[],count:0,pending:null,last:null} }
function record(s,t) {
  if (s.provider && s.provider!==t.route.provider) {
    s.turns=[]; s.anchors=[]; s.count=0
  }
  s.provider=t.route.provider
  s.count++
  s.turns.push(t)
  if (s.turns.length>maxTurns) {
    const prev=s.turns.shift()
    const group=prev.group
    if(group) {
      const same=s.anchors.filter(a=>a.group===group)
      if(same.length>=8) s.anchors.splice(s.anchors.indexOf(same[0]),1)
      s.anchors.push(prev)
    }
  }
  t.group=s.count===1?'start':pin.test(t.user)?'pin':correct.test(t.user)?'change':''
  s.last=t
}
function consume(s,{type,data,seq}) {
  if(type==='turn/start') {
    s.pending={turn:data.turn,user:'',answer:'',private:false}
    s.last=null
    return
  }
  const p=s.pending
  if(!p) return
  if(type==='user/message' && data.source?.kind==='user') {
    const raw=rawText(data)
    const user=body(data,raw)
    if (user===null) p.private=true
    if (reset.test(raw.trimStart())) {
      s.turns=[];s.anchors=[];s.count=0
      p.user=''
    }
    if(user) p.user=excerpt([p.user,user].filter(Boolean).join('\n'),1400,pin.test(user)?pin:correct)
    p.answer=''
  }
  if(type==='assistant/message' && data.turn===p.turn && !data.interrupted) {
    const msg=data.message
    if(msg.content.some(b=>b.type==='tool-call')) return
    const text=body(msg)
    if(text===null) p.private=true
    if(text) {
      p.answer=excerpt(text,2000,pending)
      p.route={provider:msg.source?.provider,model:msg.source?.model}
    }
  }
  if(type!=='turn/end') return
  s.pending=null
  if(data.turn!==p.turn || data.reason?.kind!=='completed') return
  if(p.private) { s.last={private:true,seq}; return }
  if(p.user && p.answer && p.route?.provider && p.route.model) record(s,{...p,seq})
}

// The first pass is paged. Later predictions only read the suffix published since cursor.
// Do not share the same mutable page state with a cancelled reader.
export function createReader() {
  const cache=new WeakMap()
  return async function read(session,signal) {
    const end=session.seq
    // A DSH fork stores its parent history as a prefix of the new session.
    const start=session.inheritedEventCount ?? 0
    if (!Number.isSafeInteger(start) || start<0 || start>end) throw Error('Invalid session boundary')
    const prev=cache.get(session)
    const s=prev && prev.start===start && prev.cursor<=end ? {...prev,turns:prev.turns.slice(),anchors:prev.anchors.slice(),
      pending:prev.pending && {...prev.pending}} : fresh(start)
    while(s.cursor<end) {
      signal.throwIfAborted()
      const to=Math.min(end,s.cursor+256)
      const events=await session.readEvents(s.cursor,to)
      signal.throwIfAborted()
      if (events.length!==to-s.cursor || events[0]?.seq!==s.cursor || events.at(-1)?.seq!==to-1)
        throw Error('Incomplete session page')
      for(const event of events) consume(s,event)
      s.cursor=to
      if(to<end) await new Promise(r=>setImmediate(r))
    }
    if ((cache.get(session)?.cursor??0)<=end || session.seq===end) cache.set(session,s)
    return s
  }
}

const noise=new Set('一下 这个 那个 可以 帮我 现在 能不 不能 我想 怎样 怎么 然后 已经 还有 继续 我们 是否 需要 进行 问题 为什么 please the this that and for'.split(' '))
function words(s) {
  const out=new Set()
  for (const m of s.normalize('NFKC').toLowerCase().matchAll(/[\p{Script=Han}]+|[a-z0-9][a-z0-9._+-]*/gu)) {
    const w=m[0]
    if (/^[a-z0-9]/.test(w)) {if(w.length>1 && !noise.has(w)) out.add(w);continue}
    for(let i=0;i<w.length-1;i++) if(!noise.has(w.slice(i,i+2))) out.add(w.slice(i,i+2))
  }
  return out
}
function rank(history,recent) {
  const latest=recent.at(-1)
  const terms=words(clip(latest.user,220))
  const clues=words(latest.answer.slice(-450)+' '+(recent.at(-2)?.user??''))
  const query=[...new Set([...terms,...clues])].slice(0,120)
  const freq=new Map()
  const docs=history.map(t=>{
    const doc=(t.user+' '+t.answer).normalize('NFKC').toLowerCase()
    const matches=query.filter(w=>doc.includes(w))
    for(const w of matches) freq.set(w,(freq.get(w)||0)+1)
    return {t,matches}
  })
  // Rare project names and Chinese substrings from the user's last message outrank boilerplate.
  for(const d of docs) {
    d.score=0
    for(const w of d.matches) {
      if (history.length>5 && freq.get(w) > history.length*0.7) continue
      const idf=Math.log((history.length+1)/(freq.get(w)+.5))
      d.score+=idf*(terms.has(w)?3:1)*(w.length>=4?2:1)
    }
  }
  return docs.sort((a,b)=>b.score-a.score || b.t.seq-a.t.seq)
}
function relevant(s,matches,n) {
  if(s.length<=n || !matches?.length) return clip(s,n)
  const phrases=sentences(s)
  const best=phrases.map(str=>({str,hits:matches.filter(w=>str.toLowerCase().includes(w)).length}))
    .sort((a,b)=>b.hits-a.hits)[0]
  return best?.hits ? clip(best.str,n) : clip(s,n)
}
export function buildContext(s,long=true) {
  const last=s.last
  if(!last || last.private) return last
  const recent=s.turns.slice(long?-6:-4)
  const history=long?[...s.anchors,...s.turns.slice(0,-recent.length)]:[]
  const selected=new Map()
  const payload=()=>JSON.stringify([...selected.values()].sort((a,b)=>a.turn-b.turn))
  function add(t,why,u,a,matches) {
    if(!t || selected.has(t.seq)) return
    const user=matches?relevant(t.user,matches,u):excerpt(t.user,u,why==='记住'?pin:correct)
    const answer=matches?relevant(t.answer,matches,a):excerpt(t.answer,a,pending)
    selected.set(t.seq,{turn:t.turn,why,user,answer})
    if(payload().length>MAX_JSON) selected.delete(t.seq)
  }
  add(last,'最新',720,1400)
  if(!selected.size) add(last,'最新',300,480)
  if(!selected.size) return null
  const back=history.slice().reverse()
  add(history[0],'起点',300,90)
  add(back.find(t=>correct.test(t.user)),'修正',290,100)
  add(back.find(t=>pin.test(t.user)),'记住',270,60)
  const refs=last.user.matchAll(/(?:第\s*(\d{1,6})\s*轮|\bturn\s*#?(\d{1,6})\b)/giu)
  for(const m of [...refs].slice(0,2)) add(history.find(t=>t.turn===Number(m[1]||m[2])),'点名',200,280)
  for(const t of recent.slice(0,-1).reverse()) add(t,'近期',long?180:370,long?220:400)
  if(history.length) {
    const ranked=rank(history,recent)
    for(const d of ranked.filter(d=>d.score>0 && !selected.has(d.t.seq)).slice(0,3))
      add(d.t,'相关',180,200,d.matches)
    add(back.find(t=>pending.test(t.answer) && !selected.has(t.seq)),'曾待办',110,160)
    add(back.find(t=>goal.test(t.user) && !selected.has(t.seq)),'目标',190,60)
    for(const t of back.filter(t=>correct.test(t.user)&&!selected.has(t.seq)).slice(0,2)) add(t,'修正',180,70)
  }
  const json=payload()
  return {seq:last.seq,route:last.route,json,turns:JSON.parse(json).map(t=>t.turn),count:long?s.count:recent.length}
}
