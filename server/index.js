import express from 'express'
import cors from 'cors'

const app = express()
const port = Number(process.env.PORT || 3000)
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'https://z9763199-tech.github.io')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(cors({
  origin(origin, callback) {
    // Permit command-line health checks and same-origin requests without an Origin header.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by CORS'))
  },
  methods: ['GET', 'POST', 'OPTIONS'],
}))
app.use(express.json({ limit: '32kb' }))

// A small per-process limit to avoid accidental loops running up API costs.
const requestsByIp = new Map()
app.use('/api/', (req, res, next) => {
  const now = Date.now()
  const key = req.ip || req.socket.remoteAddress || 'unknown'
  const recent = (requestsByIp.get(key) || []).filter((time) => now - time < 60_000)
  if (recent.length >= 5) return res.status(429).json({ error: '请求过于频繁，请一分钟后再试。' })
  recent.push(now)
  requestsByIp.set(key, recent)
  next()
})

app.get('/health', (_req, res) => res.json({ ok: true }))

app.post('/api/research', async (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
  const market = typeof req.body?.market === 'string' ? req.body.market.trim() : ''
  const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : ''

  if (!title || title.length > 160 || market.length > 100 || goal.length > 500) {
    return res.status(400).json({ error: '请填写主题；主题最多 160 字，市场最多 100 字，目标最多 500 字。' })
  }

  // OPENAI_API_KEY / OPENAI_MODEL remain supported as aliases for existing Render setups.
  const deepseekApiKey = process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY
  if (!process.env.TAVILY_API_KEY || !deepseekApiKey) {
    return res.status(503).json({ error: '服务端尚未配置搜索和 AI 密钥。请检查 TAVILY_API_KEY 与 DEEPSEEK_API_KEY。' })
  }

  try {
    const searchResponse = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: process.env.TAVILY_API_KEY,
        query: `${title} ${market} ${goal} 市场规模 竞争对手 定价 行业趋势`,
        search_depth: 'basic',
        topic: 'general',
        max_results: 5,
        include_answer: false,
      }),
      signal: AbortSignal.timeout(30_000),
    })
    const searchData = await searchResponse.json().catch(() => ({}))
    if (!searchResponse.ok) {
      console.error('Tavily request failed:', searchResponse.status, searchData?.detail || searchData?.error)
      return res.status(502).json({ error: '联网搜索失败，请检查 Tavily 账号额度和服务端密钥。' })
    }

    const sources = (Array.isArray(searchData.results) ? searchData.results : []).map((item, index) => ({
      id: String(index + 1),
      title: String(item.title || '未命名来源').slice(0, 300),
      url: String(item.url || ''),
      notes: String(item.content || '').slice(0, 3000),
      score: typeof item.score === 'number' ? item.score : null,
    })).filter((source) => source.url.startsWith('https://') || source.url.startsWith('http://'))

    if (!sources.length) return res.status(502).json({ error: '搜索没有返回可用来源，请换个主题重试。' })

    const sourceContext = sources.map((source, i) => `[${i + 1}] ${source.title}\nURL: ${source.url}\n摘要: ${source.notes}`).join('\n\n')
    const aiResponse = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${deepseekApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL || process.env.OPENAI_MODEL || 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: '你是严谨的市场研究助理。仅根据提供的搜索结果撰写中文研究草稿。不要把推测写成事实；没有证据的数据明确标为未知。重要事实使用 [n] 标注对应来源编号。报告应包含执行摘要、市场与需求、竞争格局、定价/商业模式、机会与风险、建议及信息局限。',
          },
          {
            role: 'user',
            content: `主题：${title}\n目标市场：${market || '未指定'}\n研究目标：${goal || '概览'}\n\n以下是搜索结果，请用它们撰写有引用的市场调研草稿：\n\n${sourceContext}`,
          },
        ],
        max_tokens: 1800,
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(60_000),
    })
    const aiData = await aiResponse.json().catch(() => ({}))
    if (!aiResponse.ok) {
      console.error('DeepSeek request failed:', aiResponse.status, aiData?.error?.message)
      return res.status(502).json({ error: 'DeepSeek 生成失败，请检查 API 密钥、账户余额和模型权限。' })
    }

    const report = aiData.choices?.[0]?.message?.content
    if (typeof report !== 'string' || !report.trim()) {
      return res.status(502).json({ error: 'DeepSeek 没有返回报告内容，请稍后重试。' })
    }
    return res.json({ report: report.trim(), sources, generatedAt: new Date().toISOString() })
  } catch (error) {
    console.error('Research request error:', error)
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError'
    return res.status(timedOut ? 504 : 500).json({ error: timedOut ? '调研请求超时，请稍后重试。' : '调研服务暂时不可用，请稍后重试。' })
  }
})

app.listen(port, '0.0.0.0', () => console.log(`Research API listening on ${port}`))
