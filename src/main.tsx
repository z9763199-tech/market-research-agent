import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { researchReport, salesPlatforms, type ResearchSource } from './research'

type Report = {
  id: string; title: string; market: string; industry?: string; budget?: string; timeRange?: string; depth?: string; goal: string
  platforms?: string[]; markdown: string; sources: ResearchSource[]; updatedAt: string
}
type FormState = { title: string; market: string; industry: string; budget: string; timeRange: string; depth: string; goal: string; platforms: string[] }
const STORAGE_KEY = 'marketlens-reports-v2'
const blankForm: FormState = { title: '', market: '', industry: '', budget: '未设定', timeRange: '最新可得数据', depth: '深度调查', goal: '', platforms: [] }
const industries = ['消费电子', '家居及生活用品', '美妆及个人护理', '服装鞋包及配饰', '汽车及汽车用品', '食品及饮料', '母婴用品', '宠物用品', '户外及运动用品', '工业产品及机械设备', '建筑材料', '医疗健康相关产品', '农业产品及设备', '办公用品', '新能源及储能', '化工及新材料', 'B2B工业产品', '其他 / 自定义']
const depths = ['快速调查', '深度调查', '全产业链调查']

function readReports(): Report[] {
  try { const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(parsed) ? parsed as Report[] : [] } catch { return [] }
}

function inlineText(text: string): React.ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g
  return text.split(pattern).filter(Boolean).map((part, index) => {
    const bold = part.match(/^\*\*(.+)\*\*$/)
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/)
    if (bold) return <strong key={index}>{bold[1]}</strong>
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>
    return part.replace(/\\([*_#`])/g, '$1')
  })
}

function ReportView({ markdown }: { markdown: string }) {
  const lines = markdown.split(/\r?\n/)
  const blocks: React.ReactNode[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i].trim()
    if (!line) { i++; continue }
    if (line.startsWith('```chart-json')) {
      const jsonLines: string[] = []; i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) jsonLines.push(lines[i++])
      i++
      try {
        const spec = JSON.parse(jsonLines.join('\n')) as { title?: string; unit?: string; data?: Array<{ label: string; value: number }> }
        const data = (spec.data || []).filter((item) => Number.isFinite(item.value)).slice(0, 10)
        const max = Math.max(...data.map((item) => item.value), 1)
        blocks.push(<figure key={`chart-${i}`} style={{ margin: '22px 0', padding: 18, background: '#f8fafc', border: '1px solid #e6ebf2', borderRadius: 14 }}><figcaption style={{ fontWeight: 750, marginBottom: 12 }}>{spec.title || '数据对比'} {spec.unit ? `（${spec.unit}）` : ''}</figcaption>{data.map((item, index) => <div key={index} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 70px', alignItems: 'center', gap: 10, margin: '9px 0', fontSize: 13 }}><span>{item.label}</span><div style={{ background: '#e8edf5', borderRadius: 8, height: 14 }}><div style={{ background: '#0b7a82', width: `${Math.max(1, item.value / max * 100)}%`, height: '100%', borderRadius: 8 }} /></div><span>{item.value.toLocaleString()}</span></div>)}</figure>)
      } catch { /* ignore malformed chart blocks */ }
      continue
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      const Tag = (heading[1].length === 1 ? 'h2' : heading[1].length === 2 ? 'h3' : 'h4') as 'h2' | 'h3' | 'h4'
      blocks.push(<Tag key={`h-${i}`} style={{ color: '#172d46', margin: '28px 0 12px', lineHeight: 1.4 }}>{inlineText(heading[2].replace(/\s*#+\s*$/, ''))}</Tag>); i++; continue
    }
    if (line.startsWith('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim())
        if (!cells.every((cell) => /^:?-{2,}:?$/.test(cell))) rows.push(cells)
        i++
      }
      const header = rows.shift() || []
      blocks.push(<div key={`table-${i}`} style={{ overflowX: 'auto', margin: '16px 0' }}><table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 14 }}><thead><tr>{header.map((cell, j) => <th key={j} style={{ textAlign: 'left', background: '#f1f5f9', padding: 10, borderBottom: '1px solid #dfe5ed' }}>{inlineText(cell)}</th>)}</tr></thead><tbody>{rows.map((row, r) => <tr key={r}>{header.map((_, c) => <td key={c} style={{ padding: 10, verticalAlign: 'top', borderBottom: '1px solid #e9edf2' }}>{inlineText(row[c] || '')}</td>)}</tr>)}</tbody></table></div>); continue
    }
    if (/^[-•]\s+/.test(line) || /^\d+[.)、]\s+/.test(line)) {
      const ordered = /^\d/.test(line); const items: string[] = []
      while (i < lines.length && (/^\s*[-•]\s+/.test(lines[i]) || /^\s*\d+[.)、]\s+/.test(lines[i]))) items.push(lines[i++].replace(/^\s*(?:[-•]|\d+[.)、])\s+/, ''))
      const List = ordered ? 'ol' : 'ul'
      blocks.push(<List key={`list-${i}`} style={{ paddingLeft: 24, margin: '10px 0' }}>{items.map((item, j) => <li key={j} style={{ margin: '6px 0' }}>{inlineText(item)}</li>)}</List>); continue
    }
    const paragraph = [line]; i++
    while (i < lines.length && lines[i].trim() && !/^(#{1,3})\s|^```|^\||^[-•]\s|^\d+[.)、]\s/.test(lines[i].trim())) paragraph.push(lines[i++].trim())
    blocks.push(<p key={`p-${i}`} style={{ margin: '9px 0', lineHeight: 1.85 }}>{paragraph.map((part, j) => <React.Fragment key={j}>{j > 0 ? ' ' : ''}{inlineText(part)}</React.Fragment>)}</p>)
  }
  return <div className="report-content">{blocks}</div>
}

function App() {
  const [reports, setReports] = useState<Report[]>(readReports)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(blankForm)
  const [customBudget, setCustomBudget] = useState('')
  const [customIndustry, setCustomIndustry] = useState('')
  const [customTimeRange, setCustomTimeRange] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reports)) } catch { setError('浏览器本地存储空间不足，请先导出重要报告。') } }, [reports])
  const selected = reports.find((report) => report.id === selectedId) || null
  const filtered = useMemo(() => reports.filter((report) => `${report.title} ${report.market} ${report.goal} ${report.industry || ''}`.toLowerCase().includes(query.toLowerCase())), [reports, query])

  async function generate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const title = form.title.trim()
    const market = form.market.trim() || '全球（请推荐值得进一步调查的国家）'
    const industry = form.industry === '其他 / 自定义' ? customIndustry.trim() : form.industry
    const budget = form.budget === '自定义预算' ? customBudget.trim() : form.budget
    const timeRange = form.timeRange === '自定义年份' ? customTimeRange.trim() : form.timeRange
    if (!title) { setError('请先填写研究主题。'); return }
    if (form.industry === '其他 / 自定义' && !industry) { setError('请填写自定义行业。'); return }
    if (form.budget === '自定义预算' && !budget) { setError('请填写预算和币种。'); return }
    if (form.timeRange === '自定义年份' && !timeRange) { setError('请填写自定义年份。'); return }

    setBusy(true); setError(''); setNotice('正在按所选平台检索流量、竞品、价格、关键词和履约信息，可能需要一至数分钟……')
    try {
      const input = { title, market, industry, budget, timeRange, depth: form.depth, goal: form.goal.trim(), platforms: form.platforms }
      const result = await researchReport(input)
      const report: Report = { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`, ...input, markdown: result.report, sources: result.sources, updatedAt: new Date(result.generatedAt || Date.now()).toLocaleString() }
      setReports((current) => [report, ...current]); setSelectedId(report.id); setNotice(`报告已生成，使用 ${result.sources.length} 条去重来源。`)
    } catch (cause) { setNotice(''); setError(cause instanceof Error ? cause.message : '调研失败，请稍后重试。') }
    finally { setBusy(false) }
  }

  function download(report: Report) {
    const sourceList = report.sources.map((source, index) => `${index + 1}. ${source.title}\n   ${source.url}`).join('\n')
    const markdown = `# 市场调研报告：${report.title}\n\n目标国家/地区：${report.market}\n研究平台：${report.platforms?.join('、') || '综合推荐'}\n行业：${report.industry || '未指定'}\n预算：${report.budget || '未设定'}\n时间范围：${report.timeRange || '未指定'}\n研究深度：${report.depth || '深度调查'}\n生成时间：${report.updatedAt}\n\n${report.markdown}\n\n## 来源\n\n${sourceList}`
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${report.title.replace(/[\\/:*?"<>|]/g, '-') || 'market-research'}.md`; anchor.click(); URL.revokeObjectURL(url)
  }
  function removeReport(id: string) { setReports((current) => current.filter((report) => report.id !== id)); if (selectedId === id) setSelectedId(null) }
  function togglePlatform(platform: string) { setForm((current) => ({ ...current, platforms: current.platforms.includes(platform) ? current.platforms.filter((item) => item !== platform) : [...current.platforms, platform] })) }

  const page: React.CSSProperties = { minHeight: '100vh', background: '#f3f6f8', color: '#172033', fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif' }
  const button: React.CSSProperties = { border: 0, borderRadius: 10, padding: '11px 16px', background: '#087981', color: '#fff', fontWeight: 700, cursor: 'pointer' }
  const card: React.CSSProperties = { background: '#fff', border: '1px solid #e3e8ed', borderRadius: 16, padding: 22, boxShadow: '0 4px 18px rgba(20,40,80,.035)' }
  const field: React.CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 7, border: '1px solid #d5dce2', borderRadius: 9, padding: '11px 12px', font: 'inherit', color: '#172033', background: '#fff' }
  const label: React.CSSProperties = { display: 'block', marginBottom: 14, fontWeight: 650 }

  return <div style={page}>
    <header style={{ background: '#fff', borderBottom: '1px solid #e5e9f0', padding: '15px 5vw', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}><div><div style={{ fontSize: 20, fontWeight: 800 }}>MarketLens</div><div style={{ color: '#697586', fontSize: 12, marginTop: 3 }}>全球商业市场调研工作台</div></div><span style={{ color: '#16834a', fontSize: 13, fontWeight: 650 }}>联网调研 API</span></header>
    <main style={{ maxWidth: 1320, margin: '0 auto', padding: '32px 20px 60px' }}>
      <div style={{ marginBottom: 24 }}><div style={{ color: '#087981', fontSize: 12, fontWeight: 800, letterSpacing: '.12em' }}>GLOBAL COMMERCIAL RESEARCH</div><h1 style={{ fontSize: 30, margin: '8px 0' }}>让市场证据支持商业决策</h1><p style={{ margin: 0, color: '#697586' }}>选择目标销售平台，比较流量、竞争、价格、关键词和履约机会。</p></div>
      <div className="research-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 390px) minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <section style={card}>
          <h2 style={{ margin: '0 0 16px', fontSize: 19 }}>新建市场调研</h2>
          <form onSubmit={generate}>
            <label style={label}>产品 / 研究主题<input style={field} maxLength={160} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：汽车方向盘套、户用储能" /></label>
            <label style={label}>目标国家或地区（可输入多个）<input style={field} maxLength={300} value={form.market} onChange={(e) => setForm({ ...form, market: e.target.value })} placeholder="例如：美国、日本、巴西；留空则分析全球" /></label>
            <label style={label}>行业<select style={field} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}><option value="">由产品主题判断</option>{industries.map((item) => <option key={item}>{item}</option>)}</select></label>
            {form.industry === '其他 / 自定义' && <label style={label}>自定义行业<input style={field} maxLength={100} value={customIndustry} onChange={(e) => setCustomIndustry(e.target.value)} placeholder="输入行业名称" /></label>}
            <label style={label}>预算范围<select style={field} value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })}><option>未设定</option><option>低于 1 万美元</option><option>1 万–5 万美元</option><option>5 万–20 万美元</option><option>20 万–100 万美元</option><option>100 万美元以上</option><option>自定义预算</option></select></label>
            {form.budget === '自定义预算' && <label style={label}>自定义预算和币种<input style={field} maxLength={100} value={customBudget} onChange={(e) => setCustomBudget(e.target.value)} placeholder="例如：人民币 50 万元" /></label>}
            <label style={label}>时间范围<select style={field} value={form.timeRange} onChange={(e) => setForm({ ...form, timeRange: e.target.value })}><option>最新可得数据</option><option>近 1 年</option><option>近 3 年</option><option>近 5 年</option><option>未来 1–3 年预测（须标注预测）</option><option>自定义年份</option></select></label>
            {form.timeRange === '自定义年份' && <label style={label}>自定义��份<input style={field} maxLength={100} value={customTimeRange} onChange={(e) => setCustomTimeRange(e.target.value)} placeholder="例如：2021–2025" /></label>}
            <label style={label}>研究深度<select style={field} value={form.depth} onChange={(e) => setForm({ ...form, depth: e.target.value })}>{depths.map((depth) => <option key={depth}>{depth}</option>)}</select></label>
            <fieldset style={{ border: '1px solid #e1e7eb', borderRadius: 10, padding: 12, margin: '0 0 15px' }}><legend style={{ fontWeight: 700, padding: '0 5px' }}>重点销售平台</legend><p style={{ color: '#758195', fontSize: 12, margin: '0 0 9px' }}>可多选；不选则根据产品和目标国家综合筛选。所选平台会增加专项检索。</p><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>{salesPlatforms.map((platform) => <label key={platform} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 500, margin: 0 }}><input type="checkbox" checked={form.platforms.includes(platform)} onChange={() => togglePlatform(platform)} />{platform}</label>)}</div></fieldset>
            <label style={{ ...label, marginBottom: 17 }}>补充研究目标<textarea style={{ ...field, minHeight: 90, resize: 'vertical' }} maxLength={1000} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} placeholder="例如：竞品、价格、消费者需求、生产和采购机会" /></label>
            <button type="submit" disabled={busy} style={{ ...button, width: '100%', opacity: busy ? .65 : 1, cursor: busy ? 'wait' : 'pointer' }}>{busy ? '正在调研…' : '开始平台与市场调研'}</button>
          </form>
          {notice && <p role="status" style={{ color: '#28734a', fontSize: 13, lineHeight: 1.5 }}>{notice}</p>}{error && <p role="alert" style={{ background: '#fff1f0', color: '#a52620', borderRadius: 8, padding: 11, fontSize: 13 }}>{error}</p>}
          <p style={{ color: '#768195', fontSize: 12, lineHeight: 1.6, marginBottom: 0 }}>流量、SEO搜索量、免运费和卖家政策因平台、地区及卖家而异；没有可靠公开数据时报告会注明待核实，不会虚构指标。</p>
        </section>
        <section style={{ ...card, minHeight: 480 }}>
          {selected ? <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}><div><div style={{ color: '#087981', fontSize: 12, fontWeight: 750 }}>市场调研 · {selected.depth || '深度调查'}</div><h2 style={{ margin: '6px 0', fontSize: 24 }}>{selected.title}</h2><div style={{ color: '#697586', fontSize: 13, lineHeight: 1.8 }}>市场：{selected.market}　行业：{selected.industry || '未指定'}<br />平台：{selected.platforms?.join('、') || '综合推荐'}<br />预算：{selected.budget || '未设定'}　时间：{selected.timeRange || '未指定'}<br />生成时间：{selected.updatedAt}</div></div><button style={{ ...button, background: '#e8f4f4', color: '#086b72' }} onClick={() => download(selected)}>导出报告</button></div>
            <ReportView markdown={selected.markdown} />
            <h3 style={{ margin: '30px 0 12px', borderTop: '1px solid #e6eaf0', paddingTop: 20 }}>来源（{selected.sources.length}）</h3>
            <ol style={{ paddingLeft: 22 }}>{selected.sources.map((source) => <li key={source.id} style={{ marginBottom: 13 }}><a href={source.url} target="_blank" rel="noreferrer" style={{ color: '#176c94', fontWeight: 650 }}>{source.title || source.url}</a>{source.notes && <div style={{ color: '#657184', fontSize: 13, lineHeight: 1.6, marginTop: 4 }}>{source.notes}</div>}</li>)}</ol>
          </> : <div style={{ textAlign: 'center', padding: '100px 15px', color: '#748094' }}><div style={{ fontSize: 34, color: '#087981' }}>⌕</div><h2 style={{ color: '#273246' }}>报告将在这里显示</h2><p>填写研究条件并选择销售平台后开始调研。</p></div>}
        </section>
      </div>
      <section style={{ ...card, marginTop: 20 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 18 }}>历史报告（{reports.length}）</h2><input aria-label="搜索报告" style={{ ...field, width: 250, marginTop: 0 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索主题、国家或行业" /></div>
        {filtered.length ? <div style={{ marginTop: 12 }}>{filtered.map((report) => <div key={report.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '13px 0', borderTop: '1px solid #edf0f4' }}><button onClick={() => setSelectedId(report.id)} style={{ border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', color: '#1e2b40', flex: 1 }}><strong>{report.title}</strong><span style={{ display: 'block', color: '#7b8595', fontSize: 12, marginTop: 4 }}>{report.market} · {(report.platforms || []).join('、') || '综合渠道'} · {report.sources.length} 条来源 · {report.updatedAt}</span></button><button onClick={() => download(report)} style={{ border: '1px solid #dbe2ec', borderRadius: 8, padding: '7px 10px', background: '#fff', cursor: 'pointer' }}>导出</button><button onClick={() => removeReport(report.id)} aria-label={`删除${report.title}`} style={{ border: 0, color: '#a33', background: 'transparent', cursor: 'pointer' }}>删除</button></div>)}</div> : <p style={{ color: '#7b8595' }}>{reports.length ? '没有匹配的报告。' : '暂无记录。报告保存在当前浏览器。'}</p>}
      </section>
      <p style={{ textAlign: 'center', color: '#8993a3', fontSize: 12, marginTop: 20 }}>重要数据、实时价格、运费及平台规则请核验来源和当地结账页面。</p>
    </main>
    <style>{`@media(max-width:900px){.research-grid{grid-template-columns:1fr!important}} .report-content a{color:#176c94;text-decoration:underline;text-underline-offset:2px}.report-content h2{border-left:3px solid #0b7a82;padding-left:11px}.report-content h3{margin-top:22px}`}</style>
  </div>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
