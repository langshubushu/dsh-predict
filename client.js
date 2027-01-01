window.__ModuleLoader__.load({
  id: '@langshubushu/dsh-predict',
  factory(require) {
    const R = require('react')
    const {createElement:h, useState, useRef, useEffect, useSyncExternalStore} = R
    const key = 'local.dsh-predict.auto.v1'
    const modeKey='local.dsh-predict.context.v2'
    const NS = 'local.dsh-predict'
    const idle = {status:'idle', text:'', reason:''}
    const messages = {
      zh: {
        'mode.long':'长对话',
        'mode.short':'近四轮',
        'mode.help':'点击切换下次预测的范围。只参考本对话当前任务。用「新任务：」开头可划分任务。',
        'mode.sent':'此次选用第 {turns} 轮。点击切换下次预测的范围。',
        'status.idle':'预测下一句',
        'status.loading':'预测中…',
        'status.busy':'当前会话未就绪',
        'status.empty':'暂无合适建议',
        'status.private':'检测到疑似凭据，已跳过',
        'failedWithReason':'预测失败：{reason}，点此重试',
        'reason.timeout':'模型响应超时',
        'reason.model':'模型没有返回可用结果',
        'reason.cancelled':'请求已取消',
        'reason.connection':'连接插件后台失败',
        'reason.unknown':'未知原因',
        'ignore':'忽略',
        'ignoreTitle':'忽略建议（Esc）',
        'autoOn':'自动 · 开',
        'autoOff':'自动 · 关',
        'autoTitle':'自动预测会额外调用当前会话上一轮使用的模型，可能产生费用',
        'autoAriaOn':'自动预测：开启。每轮回复结束后会调用上一轮使用的模型，可能产生额外费用。',
        'autoAriaOff':'自动预测：关闭。只有你点击时才会预测，预测会调用上一轮使用的模型，可能产生额外费用。',
        'cost':'可能计费 · 用上一轮模型',
        'costTitle':'每生成一次建议会调用当前会话上一轮使用的模型，可能产生费用',
        'predictTitle':'用上一轮模型预测下一句，可能产生费用',
        'acceptTitle':'按空格接受建议并填入输入框',
        'key.accept':'空格',
        'retryTitle':'点击重新预测下一句',
        'acceptLabel':'建议：{text}。按空格填入，按 Esc 忽略。',
        'live.ready':'已生成建议：{text}。按空格填入，按 Esc 忽略。',
        'live.loading':'正在生成下一句建议。',
        'live.empty':'暂无合适建议。',
        'live.private':'检测到疑似凭据，已跳过预测。',
        'live.failed':'预测失败：{reason}。可以点击重试。',
        'live.busy':'当前会话未就绪，请稍后再试。',
      },
      en: {
        'mode.long':'Long chat',
        'mode.short':'Last four',
        'mode.help':'Switch context for the next prediction. Only this task in the current chat is used. Start with “New task:” to reset.',
        'mode.sent':'Included turns {turns}. Click to switch context for the next prediction.',
        'status.idle':'Predict next prompt',
        'status.loading':'Predicting…',
        'status.busy':'Session not ready',
        'status.empty':'No good suggestion',
        'status.private':'Possible secret detected, skipped',
        'failedWithReason':'Prediction failed: {reason}. Click to retry',
        'reason.timeout':'model timed out',
        'reason.model':'model returned no usable result',
        'reason.cancelled':'request cancelled',
        'reason.connection':'could not reach the plugin host',
        'reason.unknown':'unknown reason',
        'ignore':'Ignore',
        'ignoreTitle':'Ignore suggestion (Esc)',
        'autoOn':'Auto · On',
        'autoOff':'Auto · Off',
        'autoTitle':'Auto prediction calls the model from the last reply again and may incur charges',
        'autoAriaOn':'Auto prediction: on. After each reply, the model used by that reply is called again; extra charges may apply.',
        'autoAriaOff':'Auto prediction: off. Predictions run only when you click; each prediction calls the model used by the last reply and may incur charges.',
        'cost':'May incur charges · uses last model',
        'costTitle':'Each generated suggestion calls the model used by the last reply in this session and may incur charges',
        'predictTitle':'Predict the next prompt with the last model. May incur charges',
        'acceptTitle':'Press Space to accept and fill the composer',
        'key.accept':'Space',
        'retryTitle':'Click to predict the next prompt again',
        'acceptLabel':'Suggestion: {text}. Press Space to fill, Esc to ignore.',
        'live.ready':'Suggestion ready: {text}. Press Space to fill, Esc to ignore.',
        'live.loading':'Generating a suggestion for the next prompt.',
        'live.empty':'No suitable suggestion.',
        'live.private':'Possible credential detected; prediction skipped.',
        'live.failed':'Prediction failed: {reason}. Click to retry.',
        'live.busy':'This session is not ready yet. Try again shortly.',
      },
    }
    const available = s => s?.phase === 'plain' && s.draft === '' && !s.attachmentIds?.length &&
      !s.occurrences?.length && !s.queue?.length
    const button = {border:0, background:'transparent', font:'inherit', color:'inherit', cursor:'pointer',
      padding:'3px 5px', borderRadius:6, whiteSpace:'nowrap', lineHeight:'18px'}
    const srOnly = {position:'absolute', width:1, height:1, padding:0, margin:-1, overflow:'hidden',
      clip:'rect(0 0 0 0)', whiteSpace:'nowrap', border:0}
    function reasonLabel(t, reason) {
      const k = 'reason.' + (reason || 'unknown')
      const v = t(k)
      return v === k ? t('reason.unknown') : v
    }
    function statusLabel(t, status) {
      const k = 'status.' + status
      const v = t(k)
      return v === k ? t('status.idle') : v
    }
    function liveMessage(t, status, text, reason) {
      if (text) return t('live.ready', {text})
      if (status === 'loading') return t('live.loading')
      if (status === 'empty') return t('live.empty')
      if (status === 'private') return t('live.private')
      if (status === 'busy') return t('live.busy')
      if (status === 'failed') return t('live.failed', {reason: reasonLabel(t, reason)})
      return ''
    }
    const seenReady = new Set()
    const ignoredSessions = new Set()
    function Row({session,input,predict,readCached,fill,t,subscribeLocale,localeSnapshot}) {
      useSyncExternalStore(subscribeLocale, localeSnapshot)
      const id = session.sessionId
      const [auto,setAuto] = useState(() => {try {return localStorage.getItem(key) !== '0'} catch {return true}})
      const [long,setLong] = useState(() => {try {return localStorage.getItem(modeKey)!=='recent'} catch {return true}})
      const [state,set] = useState(idle)
      const [manual,request] = useState(0)
      const usedManual = useRef(0)
      const wasBusy = useRef(false)
      const pendingAuto = useRef(false)
      const revision = useRef(0)
      const waiting = useRef()
      const row = useRef()
      const composing = useRef(false)
      const [nudge,setNudge] = useState(0)
      const timer = useRef(null)
      const suppressed = useRef(ignoredSessions.has(id))
      const restoring = useRef(null)
      const lastPeek = useRef('')
      const allowed = !session.running && !session.subagent && !session.removed && !session.blank &&
        !session.promptError && !session.lastAgentError && !session.awaitingFirstTurn && available(input)
      function stopWaiting() {
        if (timer.current) { clearTimeout(timer.current); timer.current = null }
        waiting.current?.abort()
        waiting.current = null
        restoring.current?.abort()
        restoring.current = null
      }
      function dismiss(silent) {
        if (silent) {
          pendingAuto.current = false
          suppressed.current = true
          ignoredSessions.add(id)
        }
        lastPeek.current = ''
        stopWaiting()
        set(prev => prev.status === 'idle' && !prev.text && !prev.reason ? prev : idle)
      }
      useEffect(() => {
        const ended = wasBusy.current && !session.running
        wasBusy.current = session.running
        if (session.running || !auto) pendingAuto.current = false
        if (ended && auto) {
          pendingAuto.current = true
          suppressed.current = false
          ignoredSessions.delete(id)
        }
        const asked = manual !== usedManual.current
        usedManual.current = manual
        if (asked) {
          suppressed.current = false
          ignoredSessions.delete(id)
        }
        if (!allowed) {
          stopWaiting()
          set(prev => prev.status === 'idle' && !prev.text && !prev.reason ? prev : idle)
          return
        }
        if (asked || pendingAuto.current) {
          if (!asked && waiting.current && !waiting.current.signal.aborted) return
          if (document.hidden || composing.current) return
          stopWaiting()
          const controller = new AbortController()
          const signal = controller.signal
          revision.current = input.draftRev
          waiting.current = controller
          set({status:'loading', text:'', reason:''})
          timer.current = setTimeout(async () => {
            timer.current = null
            if (signal.aborted) return
            if (document.hidden || !row.current?.getClientRects().length) {
              if (waiting.current === controller) waiting.current = null
              set(idle)
              return
            }
            try {
              const result = await predict(signal,long)
              if (signal.aborted) return
              if (waiting.current === controller) waiting.current = null
              pendingAuto.current = false
              const value = result?.ok ? result.value : undefined
              if (!value?.status) {
                set({status:'failed', text:'', reason:'connection'})
                return
              }
              if (value.status === 'ready' && value.text) seenReady.add(id)
              set({status:value.status, text:value.text || '', reason:value.reason || '', turns:value.turns})
            } catch (error) {
              if (signal.aborted) return
              if (waiting.current === controller) waiting.current = null
              pendingAuto.current = false
              set({status:'failed', text:'', reason:error?.name === 'TimeoutError' ? 'timeout' : 'connection'})
            }
          }, asked ? 20 : 120)
          return
        }
        if (auto && seenReady.has(id) && !suppressed.current && state.status === 'idle') {
          const rev = input.draftRev
          const peekKey = rev + ':' + (long ? 'long' : 'short')
          if (lastPeek.current === peekKey) return
          lastPeek.current = peekKey
          restoring.current?.abort()
          const controller = new AbortController()
          restoring.current = controller
          readCached(controller.signal,long).then(result => {
            if (controller.signal.aborted || restoring.current !== controller) return
            restoring.current = null
            const value = result?.ok ? result.value : undefined
            if (value?.status === 'ready' && value.text) {
              revision.current = rev
              set(prev => prev.status === 'idle' && !prev.text ?
                {status:'ready', text:value.text, reason:'', turns:value.turns} : prev)
            }
          }).catch(() => {
            if (restoring.current === controller) restoring.current = null
          })
        }
      }, [session.running, allowed, manual, auto, long, input.draftRev, nudge])
      useEffect(() => () => stopWaiting(), [])
      useEffect(() => {
        const onVisible = () => { if (!document.hidden) setNudge(n => n + 1) }
        const onFocus = () => { if (pendingAuto.current) setNudge(n => n + 1) }
        document.addEventListener('visibilitychange', onVisible)
        window.addEventListener('focus', onFocus)
        return () => {
          document.removeEventListener('visibilitychange', onVisible)
          window.removeEventListener('focus', onFocus)
        }
      }, [])
      const text = allowed && state.status === 'ready' && input.draftRev === revision.current ? state.text : ''
      const status = state.status === 'ready' && !text ? 'idle' : state.status
      function accept() {
        if (!text || composing.current || !fill(text, revision.current)) return false
        dismiss()
        return true
      }
      useEffect(() => {
        function matches(e) {
          const box = e.target?.closest?.('[role="textbox"][contenteditable="true"]')
          return box && box.closest('[data-composer-session]')?.getAttribute('data-composer-session') === String(id) &&
            box.closest('[data-composer-seat]') === row.current?.closest('[data-composer-seat]')
        }
        function begin(e) { if (matches(e)) {pendingAuto.current=false; composing.current=true; dismiss()} }
        function end(e) {
          if (!matches(e)) return
          composing.current=false
          if (pendingAuto.current) setNudge(n => n + 1)
        }
        function before(e) { if (matches(e)) {pendingAuto.current=false; dismiss()} }
        function down(e) {
          if (e.defaultPrevented || e.isComposing || e.keyCode===229 || composing.current ||
              e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !matches(e)) return
          if (e.key === 'Escape' && (text || (status !== 'idle' && status !== 'busy'))) {
            dismiss(true)
            return
          }
          if (e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space') {
            if (accept() || status === 'loading') {
              e.preventDefault()
              e.stopImmediatePropagation()
            }
          }
        }
        const events = {compositionstart:begin, compositionend:end, beforeinput:before, keydown:down, focusout:end}
        for (const [k,v] of Object.entries(events)) window.addEventListener(k,v,{capture:true})
        return () => { for (const [k,v] of Object.entries(events)) window.removeEventListener(k,v,{capture:true}) }
      }, [id, text, status, fill])
      if (!allowed) return null
      const toggle = () => {
        dismiss(true)
        try { localStorage.setItem(key, auto ? '0' : '1') } catch {}
        setAuto(!auto)
      }
      function changeMode() {
        pendingAuto.current = false
        dismiss(true)
        try {localStorage.setItem(modeKey,long?'recent':'long')} catch {}
        setLong(!long)
      }
      const scope = state.turns?.length ? t('mode.sent',{turns:state.turns.join('、')}) : t('mode.help')
      const busy = status === 'loading'
      const reason = reasonLabel(t, state.reason)
      const failedLabel = t('failedWithReason', {reason})
      const label = text ? '↳ ' + text : status === 'failed' ? '✦ ' + failedLabel : '✦ ' + statusLabel(t, status)
      const title = text ? t('acceptTitle') : status === 'failed' ? t('retryTitle') : t('predictTitle')
      const live = liveMessage(t, status, text, state.reason)
      return h('div', {ref:row, style:{display:'flex', flexDirection:'column', gap:2, width:'100%', minWidth:0,
        fontSize:12, color:'inherit', opacity:0.86, padding:'0 3px 3px', boxSizing:'border-box'}},
        h('div', {style:{display:'flex', alignItems:'flex-start', gap:4, width:'100%', minWidth:0}},
          h('button', {type:'button', style:{...button, flex:'1 1 0%', minWidth:0, whiteSpace:'normal',
            overflowWrap:'anywhere', textAlign:'left'}, title, 'aria-label': text ? t('acceptLabel', {text}) : undefined,
            disabled:busy, onMouseDown:e=>e.preventDefault(), onClick:text ? accept : () => request(n=>n+1)},
            label),
          text && h('kbd', {style:{fontSize:11, flexShrink:0, opacity:0.75, lineHeight:'18px'}}, t('key.accept')),
          (text || busy) && h('button', {type:'button', style:{...button, flexShrink:0}, onClick:()=>dismiss(true),
            title:t('ignoreTitle'), 'aria-label':t('ignoreTitle'), 'aria-keyshortcuts':'Escape'}, t('ignore')),
          h('button', {type:'button', style:{...button, flexShrink:0, opacity:0.85}, onClick:toggle,
            'aria-pressed':auto, title:t('autoTitle'), 'aria-label': auto ? t('autoAriaOn') : t('autoAriaOff')},
            auto ? t('autoOn') : t('autoOff'))
        ),
        h('div', {style:{display:'flex', alignItems:'center', gap:6, minWidth:0, fontSize:11, lineHeight:'16px', opacity:0.68}},
          h('button',{type:'button',style:{...button,flexShrink:0,padding:'0 4px',fontWeight:550},onClick:changeMode,
            'aria-pressed':long,title:scope},t(long?'mode.long':'mode.short')+(state.turns?.length?' · '+state.turns.length:'')),
          h('span', {title:t('costTitle')}, t('cost'))
        ),
        h('span', {role:'status', 'aria-live':'polite', 'aria-atomic':'true', style:srOnly}, live)
      )
    }
    function Dock(props) { return h(Row, {...props, key:props.session.sessionId}) }
    return {
      inject:['slots','sessions','connection','conversation','locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, messages), 'DSH Predict: dictionaries')
        const t = ctx.locale.bind(NS)
        const subscribeLocale = fn => ctx.locale.subscribe(fn)
        const localeSnapshot = () => ctx.locale.getSnapshot()
        const slot = 'conversation.input.dock'
        ctx.slots.inject(slot, () => ctx.slots.register({
          name:slot, id:'local-dsh-predict', order:90,
          inject:id=>({
            t, subscribeLocale, localeSnapshot,
            predict:(signal,long) => ctx.connection.rpc.call('/local-dsh-predict',long?'next':'recent',id,signal),
            readCached:(signal,long) => ctx.connection.rpc.call('/local-dsh-predict',long?'peek-next':'peek-recent',id,signal),
            fill:(text, rev) => {
              const scope = ctx.sessions.scope(id)
              const input = scope?.get('conversation')?.input.for(scope)
              const s = input?.state.getSnapshot()
              if (!available(s) || s.draftRev !== rev || ctx.sessions.binding(id)?.session.getSnapshot().running !== false) return false
              input.setDraft(text)
              input.focus()
              return true
            }
          })
        }, Dock))
      }
    }
  }
})
