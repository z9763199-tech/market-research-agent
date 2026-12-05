import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { researchReport, type ResearchSource } from './research'

type Report = {
  id: string
  title: string
  market: string
  industry: string
  budget: string
  timeRange: string
  depth: string
  goal: string
  markdown: string
  sources: ResearchSource[]
  updatedAt: string
}

type FormState = Omit<Report, 'id' | 'markdown' | 'sources' | 'updatedAt'>
const STORAGE_KEY = 'marketlens-reports-v2'
const blankForm: FormState = {
  title: '', market: '', industry: '', budget: '未设定', timeRange: '最新可得数据', depth: '深度调查', goal: '',
}
const industries = ['消费电子', '家居及生活用品', '美妆及个人护理', '服装鞋包及配饰', '汽车及汽车用品', '食品及饮料', '母婴用品', '宠物用品', '户外及运动用品', '工业产品及机械设备', '建筑材料', '医疗健康相关产品', '农业产品及设备', '办公用品', '新能源及储能', '化工及新材料', 'B2B工业产品', '其他 / 自定义']
const depths = ['快速调查', '深度调查', '全产业链调查']

function readReports(): Report[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(parsed) ? parsed as Report[] : []
  } catch {
    return []
  }
}

function App() {
  const [reports, setReports] = useState<Report[]>(readReports)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(blankForm)
  const [customBudget, setCustomBudget] = useState('')
  const [customIndustry, setCustomIndustry] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reports)) } catch {
      setError('浏览器本地存储空间不足，请先导出重要报告。')
    }
  }, [reports])

  const selected = reports.find((report) => report.id === selectedId) || null
  const filtered = useMemo(() => reports.filter((report) =>
    `${report.title} ${report.market} ${report.goal} ${report.industry}`.toLowerCase().includes(query.toLowerCase()),
  ), [reports, query])

  async function generate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const title = form.title.trim()
    const market = form.market.trim() || '全球（请推荐值得进一步调查的国家）'
    const industry = form.industry === '其他 / 自定义' ? customIndustry.trim() : form.industry
    const budget = form.budget === '自定义预算' ? customBudget.trim() : form.budget
    if (!title) { setError('请先填写研究主题。'); return }
    if (form.industry === '其他 / 自定义' && !industry) { setError('请填写自定义行业。'); return }
    if (form.budget === '自定义预算' && !budget) { setError('请填写预算和币种，或选择“未设定”。'); return }

    setBusy(true)
    setError('')
    setNotice('正在联网搜索资料并生成报告；全产业链调查可能需要更长时间……')
    try {
      const input = { title, market, industry, budget, timeRange: form.timeRange, depth: form.depth, goal: form.goal.trim() }
      const result = await researchReport(input)
      const report: Report = {
        id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        ...input,
        markdown: result.report,
        sources: result.sources,
        updatedAt: new Date(result.generatedAt || Date.now()).toLocaleString(),
      }
      setReports((current) => [report, ...current])
      setSelectedId(report.id)
      setNotice('调研报告已生成并保存到此浏览器。')
    } catch (cause) {
      setNotice('')
      setError(cause instanceof Error ? cause.message : '调研失败，请稍后重试。')
    } finally {
      setBusy(false)
    }
  }

  function download(report: Report) {
    const sourceList = report.sources.map((source, index) => `${index + 1}. ${source.title}\n   ${source.url}`).join('\n')
    const markdown = `# 市场调研报告：${report.title}\n\n- 目标国家/地区：${report.market}\n- 行业：${report.industry}\n- 预算：${report.budget}\n- 时间范围：${report.timeRange}\n- 研究深度：${report.depth}\n- 研究目标：${report.goal || '全球商业机会与市场进入可行性概览'}\n- 生成时间：${report.updatedAt}\n\n${report.markdown}\n\n## 检索来源\n\n${sourceList}\n`
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${report.title.replace(/[\\/:*?"<>|]/g, '-') || 'market-research'}.md`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function removeReport(id: string) {
    setReports((current) => current.filter((report) => report.id !== id))
    if (selectedId === id) setSelectedId(null)
  }

  const page: React.CSSProperties = { minHeight: '100vh', background: '#f5f7fb', color: '#172033', fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif' }
  const button: React.CSSProperties = { border: 0, borderRadius: 10, padding: '11px 16px', background: '#2563eb', color: '#fff', fontWeight: 700, cursor: 'pointer' }
  const card: React.CSSProperties = { background: '#fff', border: '1px solid #e3e8f0', borderRadius: 16, padding: 22, boxShadow: '0 4px 18px rgba(20,40,80,.04)' }
  const field: React.CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 7, border: '1px solid #d5dce7', borderRadius: 9, padding: '11px 12px', font: 'inherit', color: '#172033', background: '#fff' }
  const label: React.CSSProperties = { display: 'block', marginBottom: 15, fontWeight: 650 }

  return <div style={page}>
    <header style={{ background: '#fff', borderBottom: '1px solid #e5e9f0', padding: '15px 5vw', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
      <div><div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-.03em' }}>✦ MarketLens</div><div style={{ color: '#697586', fontSize: 12, marginTop: 3 }}>全球商业市场调研工作台</div></div>
      <span style={{ color: '#16834a', fontSize: 13, fontWeight: 650 }}>● 联网调研 API</span>
    </header>
    <main style={{ maxWidth: 1280, margin: '0 auto', padding: '32px 20px 60px' }}>
      <div style={{ marginBottom: 24 }}><div style={{ color: '#2563eb', fontSize: 12, fontWeight: 800, letterSpacing: '.12em' }}>GLOBAL COMMERCIAL INTELLIGENCE</div><h1 style={{ fontSize: 30, margin: '8px 0' }}>把研究主题变成有来源的商业决策</h1><p style={{ margin: 0, color: '#697586' }}>从全球需求、目标国家到生产、采购、供应链和盈利机会；数据不足处会明确标注。</p></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 390px) minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <section style={card}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18 }}>新建市场调研</h2>
          <form onSubmit={generate}>
            <label style={label}>产品 / 研究主题<input style={field} maxLength={160} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：汽车方向盘套、户用储能" /></label>
            <label style={label}>目标国家或地区（可输入多个，不限洲别）<input style={field} maxLength={300} value={form.market} onChange={(e) => setForm({ ...form, market: e.target.value })} placeholder="例如：美国、日本、巴西；留空则研究全球并推荐国家" /></label>
            <label style={label}>行业<select style={field} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}><option value="">由产品主题判断</option>{industries.map((industry) => <option key={industry} value={industry}>{industry}</option>)}</select></label>
            {form.industry === '其他 / 自定义' && <label style={label}>自定义行业<input style={field} maxLength={100} value={customIndustry} onChange={(e) => setCustomIndustry(e.target.value)} placeholder="输入行业名称" /></label>}
            <label style={label}>预算范围<select style={field} value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })}><option>未设定</option><option>低于 1 万美元</option><option>1 万–5 万美元</option><option>5 万–20 万美元</option><option>20 万–100 万美元</option><option>100 万美元以上</option><option>自定义预算</option></select></label>
            {form.budget === '自定义预算' && <label style={label}>自定义预算和币种<input style={field} maxLength={100} value={customBudget} onChange={(e) => setCustomBudget(e.target.value)} placeholder="例如：人民币 50 万元；仅作研究约束" /></label>}
            <label style={label}>时间范围<select style={field} value={form.timeRange} onChange={(e) => setForm({ ...form, timeRange: e.target.value })}><option>最新可得数据</option><option>近 1 年</option><option>近 3 年</option><option>近 5 年</option><option>未来 1–3 年预测（须标注预测）</option><option>自定义年份</option></select></label>
            {form.timeRange === '自定义年份' && <label style={label}>自定义年份<input style={field} maxLength={100} value={form.timeRange === '自定义年份' ? (form as FormState & { customTimeRange?: string }).customTimeRange || '' : ''} onChange={(e) => setForm({ ...form, timeRange: `自定义年份：${e.target.value}` })} placeholder="例如：2021–2025" /></label>}
            <label style={label}>研究深度<select style={field} value={form.depth} onChange={(e) => setForm({ ...form, depth: e.target.value })}>{depths.map((depth) => <option key={depth}>{depth}</option>)}</select></label>
            <label style={{ ...label, marginBottom: 17 }}>补充研究目标<textarea style={{ ...field, minHeight: 92, resize: 'vertical' }} maxLength={1000} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} placeholder="例如：竞争对手、价格、消费者需求、生产和采购机会" /></label>
            <button type="submit" disabled={busy} style={{ ...button, width: '100%', opacity: busy ? .65 : 1, cursor: busy ? 'wait' : 'pointer' }}>{busy ? '正在调研…' : '✦ 开始全球商业调研'}</button>
          </form>
          {notice && <p role="status" style={{ color: '#28734a', fontSize: 13, lineHeight: 1.5, marginBottom: 0 }}>{notice}</p>}
          {error && <p role="alert" style={{ background: '#fff1f0', color: '#a52620', borderRadius: 8, padding: 11, fontSize: 13, lineHeight: 1.5 }}>{error}</p>}
          <p style={{ color: '#768195', fontSize: 12, lineHeight: 1.6, marginBottom: 0 }}>报告仅基于本次搜索资料生成；密钥保存在 Render 服务端。请核验关键事实、来源和实时政策。</p>
        </section>
        <section style={{ ...card, minHeight: 420 }}>
          {selected ? <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}><div><div style={{ color: '#2563eb', fontSize: 12, fontWeight: 750 }}>全球商业调研 · {selected.depth}</div><h2 style={{ margin: '6px 0', fontSize: 23 }}>{selected.title}</h2><div style={{ color: '#697586', fontSize: 13 }}>市场：{selected.market} · 行业：{selected.industry || '未指定'} · 预算：{selected.budget} · 时间：{selected.timeRange}<br />{selected.goal || '全球商业机会与市场进入可行性概览'} · {selected.updatedAt}</div></div><button style={{ ...button, background: '#eef3ff', color: '#2454b8' }} onClick={() => download(selected)}>导出 Markdown</button></div>
            <article style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, marginTop: 24, overflowWrap: 'anywhere' }}>{selected.markdown}</article>
            <h3 style={{ margin: '28px 0 12px', borderTop: '1px solid #e6eaf0', paddingTop: 20 }}>搜索来源（{selected.sources.length}）</h3>
            <ol style={{ paddingLeft: 22 }}>{selected.sources.map((source) => <li key={source.id} style={{ marginBottom: 14 }}><a href={source.url} target="_blank" rel="noreferrer" style={{ color: '#245fc5', fontWeight: 650 }}>{source.title || source.url}</a>{source.notes && <div style={{ color: '#657184', fontSize: 13, lineHeight: 1.6, marginTop: 4 }}>{source.notes}</div>}</li>)}</ol>
          </> : <div style={{ textAlign: 'center', padding: '85px 15px', color: '#748094' }}><div style={{ fontSize: 38 }}>⌕</div><h2 style={{ color: '#273246' }}>报告会显示在这里</h2><p>填写产品、市场和研究条件后开始调研。</p></div>}
        </section>
      </div>
      <section style={{ ...card, marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 18 }}>本机报告记录 <span style={{ color: '#8993a3', fontSize: 14, fontWeight: 500 }}>({reports.length})</span></h2><input aria-label="搜索报告" style={{ ...field, width: 250, marginTop: 0 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索主题、国家或行业" /></div>
        {filtered.length ? <div style={{ marginTop: 12 }}>{filtered.map((report) => <div key={report.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '13px 0', borderTop: '1px solid #edf0f4' }}><button onClick={() => setSelectedId(report.id)} style={{ border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', color: '#1e2b40', flex: 1 }}><strong>{report.title}</strong><span style={{ display: 'block', color: '#7b8595', fontSize: 12, marginTop: 4 }}>{report.market} · {report.industry || '行业未指定'} · {report.sources.length} 个来源 · {report.updatedAt}</span></button><button onClick={() => download(report)} style={{ border: '1px solid #dbe2ec', borderRadius: 8, padding: '7px 10px', background: '#fff', cursor: 'pointer' }}>导出</button><button onClick={() => removeReport(report.id)} aria-label={`删除${report.title}`} style={{ border: 0, color: '#a33', background: 'transparent', cursor: 'pointer' }}>删除</button></div>)}</div> : <p style={{ color: '#7b8595', marginBottom: 0 }}>{reports.length ? '没有匹配的报告。' : '暂无记录。报告保存在当前浏览器。'}</p>}
      </section>
      <p style={{ textAlign: 'center', color: '#8993a3', fontSize: 12, marginTop: 20 }}>AI 生成内容仅供研究参考；搜索结果可能不完整，关键数据和法规请核验原始来源。</p>
    </main>
  </div>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
