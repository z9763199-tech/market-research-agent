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
  searchStats?: { queries: number; sources: number }
}

export type ResearchInput = {
  title: string
  market: string
  industry: string
  budget: string
  timeRange: string
  depth: string
  goal: string
  platforms: string[]
}

export const salesPlatforms = [
  'Amazon',
  'Facebook',
  'Instagram',
  'Shopify / Google 独立站',
  'AliExpress',
  'eBay',
  'Etsy',
  'Walmart Marketplace',
  'TikTok Shop',
  'Alibaba.com 国际站',
] as const

const apiBase = 'https://market-research-agent-lbs5.onrender.com'

/** Calls the server-side research endpoint. API credentials remain on Render. */
export async function researchReport(input: ResearchInput): Promise<ResearchResult> {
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
