export type ResearchSource = {
  id: string
  title: string
  url: string
  notes: string
  score?: number | null
}

export type ResearchResult = {
  report: string
  sources: ResearchSource[]
  generatedAt: string
}

const apiBase = (import.meta.env.VITE_RESEARCH_API_URL || 'https://market-research-agent-lbs5.onrender.com').replace(/\/$/, '')

/** Calls the server-side research endpoint. API credentials remain on Render. */
export async function researchReport(input: { title: string; market: string; goal: string }): Promise<ResearchResult> {
  const response = await fetch(`${apiBase}/api/research`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `调研请求失败（${response.status}）`)
  }
  if (typeof data.report !== 'string' || !Array.isArray(data.sources)) {
    throw new Error('调研服务返回的数据格式不正确。')
  }
  return data as ResearchResult
}
