import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { researchReport, type ResearchSource } from './research'

type Report = {
  id: string; title: string; market: string; industry?: string; budget?: string; timeRange?: string; depth?: string; goal: string
  markdown: string; sources: ResearchSource[]; updatedAt: string
}
type FormState = { title: string; market: string; industry: string; budget: string; timeRange: string; depth: string; goal: string }
const STORAGE_KEY = 'marketlens-reports-v2'
const blankForm: FormState = { title: '', market: '', industry: '', budget: '未设定', timeRange: '最新可得数据', depth: '深度调查', goal: '' }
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

function Chart({ spec }: { spec: { title?: string; unit?: string; data?: Array<{ label: string; value: number }> } }) {
  const data = (Array.isArray(spec.data) ? spec.data : []).filter((item) => typeof item.value === 'number' && Number.isFinite(item.value)).slice(0, 12)
  if (!data.length) return null
  const max = Math.max(...data.map((item) => item.value), 1)
  const width = 560
  const rowHeight = 42
  return <figure style={{ margin: '22px 0', padding: 20, background: '#f8fafc', border: '1px solid #e6ebf2', borderRadius: 14, overflowX: 'auto' }}>
    <figcaption style={{ fontSize: 17, fontWeight: 750, marginBottom: 15 }}>{spec.title || '数据对比'}{spec.unit ? <span style={{ fontSize: 12, color: '#758195', fontWeight: 500 }}>（{spec.unit}）</span> : null}</figcaption>
    <svg role="img" aria-label={spec.title || '数据对比图'} width="100%" viewBox={`0 0 ${width} ${data.length * rowHeight + 8}`} style={{ minWidth: 360, display: 'block' }}>
      {data.map((item, index) => {
        const y = index * rowHeight + 4
        const barWidth = Math.max(2, (Math.max(0, item.value) / max) * 330)
        return <g key={`${item.label}-${index}`}>
          <text x="0" y={y + 20} fontSize="12" fill="#526075">{item.label.length > 18 ? `${item.label.slice(0, 18)}…` : item.label}</text>
          <rect x="170" y={y + 4} width="330" height="18" rx="8" fill="#e8edf5" />
          <rect x="170" y={y + 4} width={barWidth} height="18" rx="8" fill="#0b7a82" />
          <text x={Math.min(510, 178 + barWidth)} y={y + 19} fontSize="12" fill="#263449">{item.value.toLocaleString()}</text>
        </g>
      })}
    </svg>
    <div style={{ color: '#8490a1', fontSize: 11, marginTop: 7 }}>图表仅呈现报告中提供的数值；请结合来源和统计口径解读。</div>
  </figure>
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
      try { blocks.push(<Chart key={`chart-${i}`} spec={JSON.parse(jsonLines.join('\n'))} />) } catch { /* malformed model chart is omitted */ }
      continue
    }
    if (line.startsWith('```')) {
      i++
      const code: string[] = []
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++])
      i++; blocks.push(<pre key={`code-${i}`} style={{ whiteSpace: 'pre-wrap', background: '#f4f6f9', padding: 14, borderRadius: 10 }}>{code.join('\n')}</pre>); continue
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

    setBusy(true); setError(''); setNotice('正在进行多主题联网搜索并整理报告，可能需要一至数分钟……')
    try {
      const input = { title, market, industry, budget, timeRange, depth: form.depth, goal: form.goal.trim() }
      const result = await researchReport(input)
      const report: Report = { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`, ...input, markdown: result.report, sources: result.sources, updatedAt: new Date(result.generatedAt || Date.now()).toLocaleString() }
      setReports((current) => [report, ...current]); setSelectedId(report.id); setNotice(`报告已生成，使用 ${result.sources.length} 条去重来源。`)
    } catch (cause) { setNotice(''); setError(cause instanceof Error ? cause.message : '调研失败，请稍后重试。') }
    finally { setBusy(false) }
  }

  function download(report: Report) {
    const sourceList = report.sources.map((source, index) => `${index + 1}. ${source.title}\n   ${source.url}`).join('\n')
    const markdown = `# 市场调研报告：${report.title}\n\n目标国家/地区：${report.market}\n行业：${report.industry || '未指定'}\n预算：${report.budget || '未设定'}\n时间范围：${report.timeRange || '未指定'}\n研究深度：${report.depth || '深度调查'}\n研究目标：${report.goal || '全球商业机会与市场进入可行性概览'}\n生成时间：${report.updatedAt}\n\n${report.markdown}\n\n## 来源\n\n${sourceList}`
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${report.title.replace(/[\\/:*?"<>|]/g, '-') || 'market-research'}.md`; anchor.click(); URL.revokeObjectURL(url)
  }
  function removeReport(id: string) { setReports((current) => current.filter((report) => report.id !== id)); if (selectedId === id) setSelectedId(null) }

  const page: React.CSSProperties = { minHeight: '100vh', background: '#f3f6f8', color: '#172033', fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif' }
  const button: React.CSSProperties = { border: 0, borderRadius: 10, padding: '11px 16px', background: '#087981', color: '#fff', fontWeight: 700, cursor: 'pointer' }
  const card: React.CSSProperties = { background: '#fff', border: '1px solid #e3e8ed', borderRadius: 16, padding: 22, boxShadow: '0 4px 18px rgba(20,40,80,.035)' }
  const field: React.CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 7, border: '1px solid #d5dce2', borderRadius: 9, padding: '11px 12px', font: 'inherit', color: '#172033', background: '#fff' }
  const label: React.CSSProperties = { display: 'block', marginBottom: 14, fontWeight: 650 }

  return <div style={page}>
    <header style={{ background: '#fff', borderBottom: '1px solid #e5e9f0', padding: '15px 5vw', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}><div><div style={{ fontSize: 20, fontWeight: 800 }}>MarketLens</div><div style={{ color: '#697586', fontSize: 12, marginTop: 3 }}>全球商业市场调研工作台</div></div><span style={{ color: '#16834a', fontSize: 13, fontWeight: 650 }}>联网调研 API</span></header>
    <main style={{ maxWidth: 1320, margin: '0 auto', padding: '32px 20px 60px' }}>
      <div style={{ marginBottom: 24 }}><div style={{ color: '#087981', fontSize: 12, fontWeight: 800, letterSpacing: '.12em' }}>GLOBAL COMMERCIAL RESEARCH</div><h1 style={{ fontSize: 30, margin: '8px 0' }}>让市场证据支持商业决策</h1><p style={{ margin: 0, color: '#697586' }}>全球视角、目标国家分析、供应链和盈利机会；数据不足处会明确说明。</p></div>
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
            {form.timeRange === '自定义年份' && <label style={label}>自定义年份<input style={field} maxLength={100} value={customTimeRange} onChange={(e) => setCustomTimeRange(e.target.value)} placeholder="例如：2021–2025" /></label>}
            <label style={label}>研究深度<select style={field} value={form.depth} onChange={(e) => setForm({ ...form, depth: e.target.value })}>{depths.map((depth) => <option key={depth}>{depth}</option>)}</select></label>
            <label style={{ ...label, marginBottom: 17 }}>补充研究目标<textarea style={{ ...field, minHeight: 90, resize: 'vertical' }} maxLength={1000} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} placeholder="例如：竞品、价格、消费者需求、生产和采购机会" /></label>
            <button type="submit" disabled={busy} style={{ ...button, width: '100%', opacity: busy ? .65 : 1, cursor: busy ? 'wait' : 'pointer' }}>{busy ? '正在调研…' : '开始全球商业调研'}</button>
          </form>
          {notice && <p role="status" style={{ color: '#28734a', fontSize: 13, lineHeight: 1.5 }}>{notice}</p>}{error && <p role="alert" style={{ background: '#fff1f0', color: '#a52620', borderRadius: 8, padding: 11, fontSize: 13 }}>{error}</p>}
          <p style={{ color: '#768195', fontSize: 12, lineHeight: 1.6, marginBottom: 0 }}>每次运行多个主题的联网检索。检索覆盖受搜索服务索引和配额限制，不代表穷尽整个互联网。</p>
        </section>
        <section style={{ ...card, minHeight: 480 }}>
          {selected ? <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}><div><div style={{ color: '#087981', fontSize: 12, fontWeight: 750 }}>市场调研 · {selected.depth || '深度调查'}</div><h2 style={{ margin: '6px 0', fontSize: 24 }}>{selected.title}</h2><div style={{ color: '#697586', fontSize: 13, lineHeight: 1.8 }}>市场：{selected.market}　行业：{selected.industry || '未指定'}<br />预算：{selected.budget || '未设定'}　时间：{selected.timeRange || '未指定'}<br />生成时间：{selected.updatedAt}</div></div><button style={{ ...button, background: '#e8f4f4', color: '#086b72' }} onClick={() => download(selected)}>导出报告</button></div>
            <ReportView markdown={selected.markdown} />
            <h3 style={{ margin: '30px 0 12px', borderTop: '1px solid #e6eaf0', paddingTop: 20 }}>来源（{selected.sources.length}）</h3>
            <ol style={{ paddingLeft: 22 }}>{selected.sources.map((source) => <li key={source.id} style={{ marginBottom: 13 }}><a href={source.url} target="_blank" rel="noreferrer" style={{ color: '#176c94', fontWeight: 650 }}>{source.title || source.url}</a>{source.notes && <div style={{ color: '#657184', fontSize: 13, lineHeight: 1.6, marginTop: 4 }}>{source.notes}</div>}</li>)}</ol>
          </> : <div style={{ textAlign: 'center', padding: '100px 15px', color: '#748094' }}><div style={{ fontSize: 34, color: '#087981' }}>⌕</div><h2 style={{ color: '#273246' }}>报告将在这里显示</h2><p>填写研究条件后开始调研。</p></div>}
        </section>
      </div>
      <section style={{ ...card, marginTop: 20 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 18 }}>历史报告（{reports.length}）</h2><input aria-label="搜索报告" style={{ ...field, width: 250, marginTop: 0 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索主题、国家或行业" /></div>
        {filtered.length ? <div style={{ marginTop: 12 }}>{filtered.map((report) => <div key={report.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '13px 0', borderTop: '1px solid #edf0f4' }}><button onClick={() => setSelectedId(report.id)} style={{ border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', color: '#1e2b40', flex: 1 }}><strong>{report.title}</strong><span style={{ display: 'block', color: '#7b8595', fontSize: 12, marginTop: 4 }}>{report.market} · {report.industry || '行业未指定'} · {report.sources.length} 条来源 · {report.updatedAt}</span></button><button onClick={() => download(report)} style={{ border: '1px solid #dbe2ec', borderRadius: 8, padding: '7px 10px', background: '#fff', cursor: 'pointer' }}>导出</button><button onClick={() => removeReport(report.id)} aria-label={`删除${report.title}`} style={{ border: 0, color: '#a33', background: 'transparent', cursor: 'pointer' }}>删除</button></div>)}</div> : <p style={{ color: '#7b8595' }}>{reports.length ? '没有匹配的报告。' : '暂无记录。报告保存在当前浏览器。'}</p>}
      </section>
      <p style={{ textAlign: 'center', color: '#8993a3', fontSize: 12, marginTop: 20 }}>AI 生成内容供商业研究参考；重要数据和法规请核验原始来源。</p>
    </main>
    <style>{`@media(max-width:900px){.research-grid{grid-template-columns:1fr!important}} .report-content a{color:#176c94;text-decoration:underline;text-underline-offset:2px}.report-content h2{border-left:3px solid #0b7a82;padding-left:11px}.report-content h3{margin-top:22px}`}</style>
  </div>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
