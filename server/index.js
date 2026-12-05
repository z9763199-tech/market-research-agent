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
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by CORS'))
  },
  methods: ['GET', 'POST', 'OPTIONS'],
}))
app.use(express.json({ limit: '32kb' }))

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

const systemPrompt = `你是一名专业的全球商业市场研究专家、国际贸易分析师、行��研究员、消费者洞察专家、供应链分析师、制造业研究员及商业战略顾问。

任务：针对合法产品或行业，开展客观、全面、可追溯、面向商业决策的全球与指定国家研究。产品可能属于消费电子、家居、美妆、服饰、汽车、食品、母婴、宠物、户外、工业机械、建筑、医疗、农业、办公、新能源、化工、新材料、B2B或其他行业。

最高原则：数据真实、来源可追溯、全球与国家双层分析、销售市场与生产及采购市场分别判断、商业价值优先、结论可执行。绝不编造市场规模、销量、份额、搜索量、价格、供应商、工能、企业背景、认证、BOM、报告名称或网址。无法核实时写“暂无可靠公开数据，无法确认”。区分官方实际数据、企业披露、第三方估算、预测、假设及分析判断。不得将推测冒充事实。

研究主题：{{TITLE}}
行业：{{INDUSTRY}}
目标国家或地区：{{MARKET}}
预算约束：{{BUDGET}}
时间范围：{{TIME_RANGE}}
研究深度：{{DEPTH}}
用户补充目标：{{GOAL}}

范围与口径：第一层分析全球；第二层对每个指定国家独立分析，不得混合；第三层建立全球与国家横向比较。没有指定国家时分析全球并推荐需验证国家。销售、生产、采购、仓储、代理及投资地点必须分别判断。优先使用官方统计、海关、国际组织、政府、上市公司年报、行业协会、学术研究、企业官网及具体产品页。消费者和平台反馈须标注个体意见与非代表性限制。

深度要求：快速调查侧重筛选、主要市场、竞品、价格和初步机会；深度调查包括消费者、竞品、生产供应、原材料配件、贸易、成本和进入建议；全产业链调查额外覆盖原材料、零部件、生产设备、模具、工艺、OEM/ODM、上下游企业、国际贸易、投资布局和各环节利润。

报告结构：
一、执行摘要：主题、行业、国家、研究日期、核心结论、最大机会、最重要风险、建议执行方向。
二、全球宏观市场：市场规模、历史趋势、增长、需求、消费区域、细分、主要国家、购买能力、行业阶段、饱和度、主要品牌、替代品、竞争格局、主要生产国和制造集群、主要出口进口地、贸易流向、产业链结构。
三、指定国家独立研究：每个国家单列章节。宏观指标只保留相关指标；分析市场规模、销售额或销量、增速、消费者画像、购买动机、偏好、痛点、价格区间、主要品牌、竞品、渠道、生产能力、OEM/ODM、本地供应商、原材料、零部件、配件、进口依赖、出口、贸易伙伴、HS编码待海关核实、关税、认证、法规、标准、物流、销售渠道、市场进入门槛及风险。不得混合国家结论。
四、消费者与竞品：目标群体、购买动机、痛点、价格敏感度、渠道偏好、原始反馈；竞品比较品牌、国家、产品型号、实际售价、功能、渠道、优势、劣势和来源。不得根据商品数或评论数推断销量。
五、生产及供应链：上游原材料、核心材料、辅助材料、零部件、配件、生产设备、模具；中游加工、零部件制造、设计、模具、OEM、ODM、装配、检测、仓储；下游品牌、批发、经销、代理、电商、零售、企业采购、维修、回收再制造。区分工厂、OEM、ODM、贸易商、经销商和平台卖家，能力、MOQ、报价、认证、产能和客户未经证实均标待核实。
六、全球与国家横向比较：市场规模、需求、增长、竞争、购买力、价格、生产、采购、原料配件、进口依赖、贸易风险、渠道、物流、进入难度、盈利和布局；分别给出推荐销售、生产、采购、仓储、代理国家。
七、成本与盈利：列出BOM及材料、零部件、加工、人工、模具、设备折旧、质检、包装、仓储、物流、关税、平台、营销、售后等。缺少报价时建立低价、主流、差异化三种明确标注的假设情景；区分毛利、贡献利润、净利润、ROI，列公式和待验证变量；不得伪装假设为实际成本。
八、商业机会与风险：终端销售、新品、升级、配件、原料、零部件、OEM/ODM、加工、供应链整合、批发代理、维修售后、回收再制造、国家布局、上下游延伸。评估需求证据、客户、竞争、门槛、资金、技术、利润、风险、可行性和优先级。
九、商业评分：满分100。需求20、购买意愿15、盈利20、竞争10、增长10、渠道10、供应链10、进入可行性5。逐项说明依据、可信度、证据不足及暂定状态；资料不足不得强行确定。给出短期、中期、长期执行计划。
十、数据来源及审计：列每条关键事实对应的机构、原始链接、发布日期、统计年份、地域、口径、来源等级及采集日期。A级政府/海关/国际组织，B级协会/年报/学术/权威机构，C级企业/平台/报价，D级社交及个体反馈。重要数据尽量双源交叉验证并说明差异来源。列数据缺口、检索限制、付费资料限制、预测、假设及待核实事项。

报告可使用清晰标题、短段落、表格及最多两个数据图表。只有对比数据真实、单位可比时才制作图表。图表数据块格式：
\`\`\`chart-json
{"type":"bar","title":"数据标题","unit":"单位","data":[{"label":"类别","value":12}]}
\`\`\`
不得使用星号装饰、emoji或AI套话。先结论后依据；结论、数据和来源必须对应。

只引用本次搜索实际提供的具体链接；不得引用首页冒充原始统计页；不得编造来源或声称已穷尽全网。`

app.post('/api/research', async (req, res) => {
  const input = req.body || {}
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  const market = typeof input.market === 'string' ? input.market.trim() : ''
  const industry = typeof input.industry === 'string' ? input.industry.trim() : ''
  const budget = typeof input.budget === 'string' ? input.budget.trim() : ''
  const timeRange = typeof input.timeRange === 'string' ? input.timeRange.trim() : ''
  const depth = typeof input.depth === 'string' ? input.depth.trim() : '深度调查'
  const goal = typeof input.goal === 'string' ? input.goal.trim() : ''

  if (!title || title.length > 160 || market.length > 300 || industry.length > 100 || budget.length > 100 || timeRange.length > 100 || depth.length > 40 || goal.length > 1000) {
    return res.status(400).json({ error: '请检查输入长度：主题最多160字、国家/地区300字、行业100字、预算和时间各100字、研究目标1000字。' })
  }
  const deepseekApiKey = process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY
  if (!process.env.TAVILY_API_KEY || !deepseekApiKey) {
    return res.status(503).json({ error: '服务端尚未配置搜索和 AI 密钥。请检查 TAVILY_API_KEY 与 DEEPSEEK_API_KEY。' })
  }

  try {
    const base = [title, industry, market, timeRange].filter(Boolean).join(' ')
    const searchQueries = [
      `${base} 全球市场规模 销售额 销量 增长率 市场预测 官方统计 行业报告`,
      `${base} 消费需求 目标消费者 购买动机 用户痛点 价格敏感度 消费者调研`,
      `${base} 主要品牌 竞品 产品型号 售价 功能 特性 产品对比 官方产品页`,
      `${base} 全球主要生产国家 制造业集群 工厂 OEM ODM 企业 产能 制造工艺`,
      `${base} 原材料 核心零部件 配件 上游供应商 原料产地 供应风险 BOM`,
      `${base} 上游 中游 下游产业链 供应商 经销商 代理商 售后 回收再制造`,
      `${base} 进出口 海关贸易数据 HS编码 关税 原产地 国际贸易伙伴`,
      `${base} ${market} 法规 认证 标准 进口限制 政府政策 监管机构`,
      `${base} 销售渠道 电商平台 Amazon Walmart B2B 经销商 零售渠道`,
      `${base} 成本价格 利润 毛利 采购成本 物流 平台费用 定价策略`,
      `${base} market size annual report trade statistics official government ${market}`,
      `${title} ${market} local language consumer demand competitors pricing supplier manufacturing`
    ]

    const queryResults = await Promise.all(searchQueries.map(async (query) => {
      try {
        const response = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query, search_depth: 'advanced', topic: 'general', max_results: 20, include_answer: false }),
          signal: AbortSignal.timeout(45_000),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) {
          console.error('Tavily query failed:', response.status, data?.detail || data?.error)
          return []
        }
        return Array.isArray(data.results) ? data.results : []
      } catch (error) {
        console.error('Tavily query error:', error)
        return []
      }
    }))

    const seenUrls = new Set()
    const sources = queryResults.flat().filter((item) => {
      const url = String(item.url || '').trim()
      if (!(url.startsWith('https://') || url.startsWith('http://')) || seenUrls.has(url)) return false
      seenUrls.add(url)
      return true
    }).slice(0, 120).map((item, index) => ({
      id: String(index + 1),
      title: String(item.title || '未命名来源').slice(0, 250),
      url: String(item.url || ''),
      notes: String(item.content || '').slice(0, 1200),
      score: typeof item.score === 'number' ? item.score : null,
    }))

    if (!sources.length) return res.status(502).json({ error: '联网搜索未返回可用来源，请检查 Tavily 额度后重试。' })

    const sourceContext = sources.map((source, i) => `[${i + 1}] ${source.title}\nURL: ${source.url}\n摘要: ${source.notes}`).join('\n\n')
    const personalizedPrompt = systemPrompt
      .replace('{{TITLE}}', title)
      .replace('{{INDUSTRY}}', industry || '根据产品主题判断，无法判断时明确说明')
      .replace('{{MARKET}}', market || '全球，并依据证据推荐国家')
      .replace('{{BUDGET}}', budget || '未提供，不自行假定资金规模')
      .replace('{{TIME_RANGE}}', timeRange || '最新可得数据并注明统计年份')
      .replace('{{DEPTH}}', depth)
      .replace('{{GOAL}}', goal || '评估全球商业机会、国家布局及市场进入可行性')

    const aiResponse = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${deepseekApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL || process.env.OPENAI_MODEL || 'deepseek-chat',
        messages: [
          { role: 'system', content: personalizedPrompt },
          { role: 'user', content: `本次执行了 ${searchQueries.length} 个主题检索，去重后提供 ${sources.length} 条来源。请严格完成全球宏观、指定国家独立分析、横向比较、消费者、竞品、供应链、成本盈利、机会风险、商业评分和来源审计。资料不足时列数据缺口，不得声称全网穷尽或未执行的核验。所有关键事实紧跟 [n] 来源编号。\n\n${sourceContext}` },
        ],
        max_tokens: 7000,
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(120_000),
    })
    const aiData = await aiResponse.json().catch(() => ({}))
    if (!aiResponse.ok) {
      console.error('DeepSeek request failed:', aiResponse.status, aiData?.error?.message)
      return res.status(502).json({ error: '报告生成失败，请检查 DeepSeek 密钥、账户余额和模型权限。' })
    }

    const report = aiData.choices?.[0]?.message?.content
    if (typeof report !== 'string' || !report.trim()) return res.status(502).json({ error: 'AI 没有返回报告内容，请稍后重试。' })
    return res.json({ report: report.trim(), sources, generatedAt: new Date().toISOString(), searchStats: { queries: searchQueries.length, sources: sources.length } })
  } catch (error) {
    console.error('Research request error:', error)
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError'
    return res.status(timedOut ? 504 : 500).json({ error: timedOut ? '调研请求超时，请稍后重试。' : '调研服务暂时不可用，请稍后重试。' })
  }
})

app.listen(port, '0.0.0.0', () => console.log(`Research API listening on ${port}`))
