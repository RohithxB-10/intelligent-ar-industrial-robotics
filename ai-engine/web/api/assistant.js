export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({error:'Use POST'})
  if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).json({error:'Use JSON'})
  const {question,component,detail} = req.body || {}
  if (typeof question !== 'string' || !question.trim() || question.length > 1200)
    return res.status(400).json({error:'Enter a question of up to 1200 characters'})
  const key = process.env.OPENROUTER_API_KEY
  if (!key) return res.status(503).json({error:'Configure OPENROUTER_API_KEY on the server'})
  try {
    const result = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method:'POST', signal:AbortSignal.timeout(45000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({
        model:'nvidia/nemotron-3.5-lightning:free',max_tokens:2000,reasoning:{enabled:false},
        messages:[
          {role:'system',content:'/no_think Give concise diagnostic guidance for an ABB IRB 2600. Ask for missing observations. Distinguish simulation from physical equipment. Refer safety-critical work to the approved site procedure, manufacturer manual and qualified personnel. Never invent specifications, fault codes or procedures.'},
          {role:'user',content:JSON.stringify({question,component:String(component||'').slice(0,80),detail:String(detail||'').slice(0,160)})}
        ]
      })
    })
    if (!result.ok) return res.status(result.status===429?429:502).json({error:'Model unavailable'})
    const answer=(await result.json()).choices?.[0]?.message?.content
    if (typeof answer!=='string' || !answer.trim()) throw Error()
    return res.status(200).json({answer})
  } catch { return res.status(502).json({error:'No model response available'}) }
}
