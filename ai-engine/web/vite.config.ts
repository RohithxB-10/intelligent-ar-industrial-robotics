import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''))
  return {
    plugins: [react(), {
      name: 'local-openrouter-assistant',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (!(req.url?.split('?')[0] === '/api/assistant')) { next(); return }
          if (req.method !== 'POST') { res.statusCode = 405; res.end(); return }
          if(req.headers['content-type']!=='application/json'){res.statusCode=415;res.end();return}
          let raw = ''
          req.on('data', chunk => { if(raw.length<8192) raw += chunk })
          req.on('end', async () => {
            try {
              const input = JSON.parse(raw)
              const key = String(process.env.OPENROUTER_API_KEY || '')
              if (!key) { res.statusCode = 401; res.end(JSON.stringify({ error: 'Configure OPENROUTER_API_KEY on the server' })); return }
              const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST', signal: AbortSignal.timeout(45000),
                headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model: 'nvidia/nemotron-3.5-lightning:free', max_tokens: 1100, reasoning: { effort: 'low', exclude: true },
                  messages: [
                    { role: 'system', content: `You are a careful industrial robot troubleshooting guide for an ABB IRB 2600. Give short, numbered diagnostic steps and explain what each result means. Never invent measurements, fault codes, or procedures. For safety critical work, tell the user to stop, follow site lockout/tagout and the manufacturer manual, and involve a qualified technician. State clearly when information is uncertain. Component: ${String(input.component || 'unknown')}. Detail: ${String(input.detail || '')}.` },
                    { role: 'user', content: String(input.question || '').slice(0, 1200) },
                  ],
                }),
              })
              const data = await upstream.json() as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } }
              res.statusCode = upstream.status
              res.setHeader('Content-Type', 'application/json')
              const answer = data.choices?.[0]?.message?.content
              if (!answer && upstream.ok) res.statusCode = 502
              res.end(JSON.stringify(answer ? { answer } : { error: data.error?.message || 'OpenRouter returned an empty response.' }))
            } catch { res.statusCode = 502; res.end(JSON.stringify({ error: 'OpenRouter request failed' })) }
          })
        })
      },
    }],
  }
})

