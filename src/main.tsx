import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { researchReport, type ResearchSource } from './research'

type Report = {
  id: string
  title: string
  market: string
  goal: string
  markdown: string
  sources: ResearchSource[]
  updatedAt: string
}

const STORAGE_KEY = 'marketlens-reports-v2'
const blankForm = { title: '', market: '全球', goal: '' }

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
  const [form, setForm] = useState(blankForm)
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
    `${report.title} ${report.market} ${report.goal}`.toLowerCase().includes(query.toLowerCase()),
  ), [reports, query])

  async function generate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const title = form.title.trim()
    if (!title) { setError('请先填写研究主题。'); return }

    setBusy(true)
    setError('')
    setNotice('正在联网搜索资料并生成报告，通常需要几十秒……')
    try {
      const result = await researchReport({ title, market: form.market, goal: form.goal.trim() })
      const report: Report = {
        id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        title,
        market: form.market,
        goal: form.goal.trim(),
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
    const markdown = `# 市场调研报告：${report.title}\n\n- 目标市场：${report.market}\n- 研究目标：${report.goal || '概览'}\n- 生成时间：${report.updatedAt}\n\n${report.markdown}\n\n## 搜索来源\n\n${sourceList}\n`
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

  return <div style={page}>
    <header style={{ background: '#fff', borderBottom: '1px solid #e5e9f0', padding: '15px 5vw', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
      <div><div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-.03em' }}>✦ MarketLens</div><div style={{ color: '#697586', fontSize: 12, marginTop: 3 }}>市场调研工作台</div></div>
      <span style={{ color: '#16834a', fontSize: 13, fontWeight: 650 }}>● 联网调研 API</span>
    </header>
    <main style={{ maxWidth: 1180, margin: '0 auto', padding: '32px 20px 60px' }}>
      <div style={{ marginBottom: 24 }}><div style={{ color: '#2563eb', fontSize: 12, fontWeight: 800, letterSpacing: '.12em' }}>MARKET RESEARCH, MADE CLEAR</div><h1 style={{ fontSize: 30, margin: '8px 0' }}>把研究主题变成有来源的报告</h1><p style={{ margin: 0, color: '#697586' }}>服务端会搜索公开资料并生成中文草稿。请核验来源与关键数据；报告保存在当前浏览器。</p></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 360px) minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <section style={card}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18 }}>新建市场调研</h2>
          <form onSubmit={generate}>
            <label style={{ display: 'block', marginBottom: 15, fontWeight: 650 }}>研究主题<input style={field} maxLength={160} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：美国宠物智能喂食器" /></label>
            <label style={{ display: 'block', marginBottom: 15, fontWeight: 650 }}>目标市场<select style={field} value={form.market} onChange={(e) => setForm({ ...form, market: e.target.value })}><option>全球</option><option>美国</option><option>中国</option><option>日本</option><option>欧洲</option><option>东南亚</option><option>其他</option></select></label>
            <label style={{ display: 'block', marginBottom: 17, fontWeight: 650 }}>研究目标<textarea style={{ ...field, minHeight: 92, resize: 'vertical' }} maxLength={500} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} placeholder="例如：分析市场机会、主要竞品与定价" /></label>
            <button type="submit" disabled={busy} style={{ ...button, width: '100%', opacity: busy ? .65 : 1, cursor: busy ? 'wait' : 'pointer' }}>{busy ? '正在调研…' : '✦ 开始联网调研'}</button>
          </form>
          {notice && <p role="status" style={{ color: '#28734a', fontSize: 13, lineHeight: 1.5, marginBottom: 0 }}>{notice}</p>}
          {error && <p role="alert" style={{ background: '#fff1f0', color: '#a52620', borderRadius: 8, padding: 11, fontSize: 13, lineHeight: 1.5 }}>{error}</p>}
          <p style={{ color: '#768195', fontSize: 12, lineHeight: 1.6, marginBottom: 0 }}>提示：生成需要 Render 服务端已设置 Tavily 和 OpenAI 密钥。不要将密钥放在网页或仓库中。</p>
        </section>
        <section style={{ ...card, minHeight: 420 }}>
          {selected ? <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}><div><div style={{ color: '#2563eb', fontSize: 12, fontWeight: 750 }}>研究报告 · {selected.market}</div><h2 style={{ margin: '6px 0', fontSize: 23 }}>{selected.title}</h2><div style={{ color: '#697586', fontSize: 13 }}>{selected.goal || '市场概览'} · {selected.updatedAt}</div></div><button style={{ ...button, background: '#eef3ff', color: '#2454b8' }} onClick={() => download(selected)}>下载 Markdown</button></div>
            <article style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, marginTop: 24, overflowWrap: 'anywhere' }}>{selected.markdown}</article>
            <h3 style={{ margin: '28px 0 12px', borderTop: '1px solid #e6eaf0', paddingTop: 20 }}>搜索来源（{selected.sources.length}）</h3>
            <ol style={{ paddingLeft: 22 }}>{selected.sources.map((source) => <li key={source.id} style={{ marginBottom: 14 }}><a href={source.url} target="_blank" rel="noreferrer" style={{ color: '#245fc5', fontWeight: 650 }}>{source.title || source.url}</a>{source.notes && <div style={{ color: '#657184', fontSize: 13, lineHeight: 1.6, marginTop: 4 }}>{source.notes}</div>}</li>)}</ol>
          </> : <div style={{ textAlign: 'center', padding: '85px 15px', color: '#748094' }}><div style={{ fontSize: 38 }}>⌕</div><h2 style={{ color: '#273246' }}>报告会显示在这里</h2><p>填写左侧主题并开始联网调研。</p></div>}
        </section>
      </div>
      <section style={{ ...card, marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 18 }}>本机报告记录 <span style={{ color: '#8993a3', fontSize: 14, fontWeight: 500 }}>({reports.length})</span></h2><input aria-label="搜索报告" style={{ ...field, width: 250, marginTop: 0 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索主题或目标…" /></div>
        {filtered.length ? <div style={{ marginTop: 12 }}>{filtered.map((report) => <div key={report.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '13px 0', borderTop: '1px solid #edf0f4' }}><button onClick={() => setSelectedId(report.id)} style={{ border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', color: '#1e2b40', flex: 1 }}><strong>{report.title}</strong><span style={{ display: 'block', color: '#7b8595', fontSize: 12, marginTop: 4 }}>{report.market} · {report.sources.length} 个来源 · {report.updatedAt}</span></button><button onClick={() => download(report)} style={{ border: '1px solid #dbe2ec', borderRadius: 8, padding: '7px 10px', background: '#fff', cursor: 'pointer' }}>导出</button><button onClick={() => removeReport(report.id)} aria-label={`删除${report.title}`} style={{ border: 0, color: '#a33', background: 'transparent', cursor: 'pointer' }}>删除</button></div>)}</div> : <p style={{ color: '#7b8595', marginBottom: 0 }}>{reports.length ? '没有匹配的报告。' : '还没有已生成的报告。'}</p>}
      </section>
      <p style={{ textAlign: 'center', color: '#8993a3', fontSize: 12, marginTop: 20 }}>AI 生成内容仅供研究参考；搜索结果可能不完整，请核验原始来源。</p>
    </main>
  </div>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
