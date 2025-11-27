import './style.css'

const app = document.querySelector('#app')

const template = `
  <main class="layout">
    <section class="status-banner">
      <div>
        <p class="eyebrow">Netlify · Vite · OpenAI</p>
        <h1>오늘 뭐 먹을까? 챗봇</h1>
        <p class="subtitle">취향을 알려주면 딱 맞는 저녁 메뉴를 골라 드려요.</p>
      </div>
      <div class="api-pill" id="api-pill" aria-live="polite">
        <span class="pill-dot"></span>
        <span id="api-pill-text">API 키 확인 중...</span>
      </div>
    </section>

    <section class="chat-panel">
      <div id="chat-log" class="chat-log" role="log" aria-live="polite">
        <div class="message assistant">
          안녕하세요! 입맛이나 상황을 알려주시면 오늘 저녁 메뉴를 정해드릴게요 🍽️
        </div>
      </div>

      <form id="chat-form" class="chat-form">
        <label class="sr-only" for="chat-input">메시지를 입력하세요</label>
        <textarea
          id="chat-input"
          name="prompt"
          rows="3"
          placeholder="예) 오늘은 가볍고 따뜻한 채식 메뉴가 먹고 싶어요"
          required
        ></textarea>
        <div class="form-footer">
          <p id="chat-hint" class="chat-hint">Tip: 인원수나 조리 시간도 말해주면 더 정확해요.</p>
          <button type="submit" class="send-btn">추천 받기</button>
        </div>
      </form>
    </section>
  </main>
`

app.innerHTML = template

const apiKey = import.meta.env.VITE_OPENAI_API_KEY
const apiPill = document.getElementById('api-pill')
const apiPillText = document.getElementById('api-pill-text')
const chatLog = document.getElementById('chat-log')
const form = document.getElementById('chat-form')
const input = document.getElementById('chat-input')
const chatHint = document.getElementById('chat-hint')

const systemPrompt =
  '너는 부드럽고 친근한 한국인 저녁 메뉴 추천 챗봇이야. ' +
  '사용자의 기분, 식단 제한, 인원수, 예산 등을 자연스럽게 되묻고 ' +
  '최소 2가지 선택지를 제안해. 각 메뉴에 간단한 설명과 곁들이면 좋을 반찬, ' +
  '추천 이유를 함께 제시해.'

const chatHistory = [{ role: 'system', content: systemPrompt }]
const MAX_HISTORY = 12

const buildMessages = () => {
  const systemMessage = chatHistory[0]
  const recentTurns = chatHistory.slice(1).slice(-MAX_HISTORY)
  return [systemMessage, ...recentTurns]
}

const setApiStatus = (state, message) => {
  apiPill.dataset.state = state
  apiPillText.textContent = message
}

const appendMessage = (role, text) => {
  const bubble = document.createElement('div')
  bubble.className = `message ${role}`
  bubble.textContent = text
  chatLog.appendChild(bubble)
  chatLog.scrollTop = chatLog.scrollHeight
}

const toggleLoading = (isLoading) => {
  input.disabled = isLoading
  form.querySelector('button').disabled = isLoading
  chatHint.textContent = isLoading ? '추천 생성 중이에요...' : 'Tip: 인원수나 조리 시간도 말해주면 더 정확해요.'
}

const fetchRecommendation = async (prompt) => {
  if (!apiKey) {
    appendMessage('assistant', 'API 키가 설정되지 않아 요청을 보낼 수 없어요. .env 파일을 확인해주세요.')
    return
  }

  toggleLoading(true)
  chatHistory.push({ role: 'user', content: prompt })

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.8,
        messages: buildMessages(),
      }),
    })

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`)
    }

    const data = await response.json()
    const reply = data.choices?.[0]?.message?.content?.trim()

    if (!reply) {
      throw new Error('응답을 읽을 수 없어요.')
    }

    chatHistory.push({ role: 'assistant', content: reply })
    appendMessage('assistant', reply)
  } catch (error) {
    console.error(error)
    appendMessage('assistant', '추천을 가져오지 못했어요. 잠시 후 다시 시도해주세요.')
    chatHistory.pop() // 직전 사용자 메시지는 다시 묻도록 제거
  } finally {
    toggleLoading(false)
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const value = input.value.trim()
  if (!value) return

  appendMessage('user', value)
  input.value = ''
  fetchRecommendation(value)
})

const checkApiKey = async () => {
  if (!apiKey) {
    setApiStatus('error', 'API 키 없음')
    return
  }

  setApiStatus('loading', '확인 중...')
  try {
    const response = await fetch('https://api.openai.com/v1/models?limit=1', {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    })
    if (!response.ok) {
      throw new Error('인증 실패')
    }
    setApiStatus('ok', '정상 작동 중')
  } catch (error) {
    console.error(error)
    setApiStatus('error', '인증 실패')
  }
}

checkApiKey()
