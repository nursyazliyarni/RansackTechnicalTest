import './style.css'
import config, { maximumScore, pointsToWin } from './config.js'
import { getPrize, getRecords, redeemPrize } from './api.js'
import { isResultPending, makeId, persistSession, queueRecords, session, syncRecords } from './session.js'
import {
  adminView, landingView, matchIntroView, matchView, prizeView, quizView,
  resultView, selectView, shell, statsView, updateMatch,
} from './views.js'

const { copy, event, match, quiz } = config
const root = document.querySelector('#app')
let playerScreen = session.win ? 'win' : session.playerId ? 'select' : 'landing'
let screen
let attempt
let result = session.win
let clock
let savingPaused = false
let prizeStatus = 'pending'
let checkingPrize = false
let prizeError = false

document.title = copy.title.join(' ') + ' | ' + event.name

function paint(focusSelector) {
  const pages = {
    landing: landingView,
    select: selectView,
    quiz: () => quizView(attempt),
    'match-intro': matchIntroView,
    match: () => matchView(attempt),
    loss: () => resultView(result),
    win: () => resultView(result),
    admin: adminView,
  }
  root.innerHTML = shell(pages[screen](), screen)
  updateSaveNotice()
  if (screen === 'win') updatePrizePanel()
  if (focusSelector) root.querySelector(focusSelector)?.focus({ preventScroll: true })
}

function show(next, focus = true) {
  clearInterval(clock)
  screen = next
  if (next !== 'admin') playerScreen = next
  paint(focus ? 'h1' : undefined)
  window.scrollTo(0, 0)

  if (next === 'admin') void loadStats()
  if (next === 'match') {
    updateMatch(attempt)
    if (updateClock()) clock = setInterval(updateClock, 100)
  }
  if (next === 'win') {
    queueRecords({ type: 'finalView', id: makeId(), attemptId: result.id })
    void checkPrize()
  }
}

function navigate(focus) {
  show(location.hash === '#admin' ? 'admin' : playerScreen, focus)
}

function goHome() {
  session.playerId = null
  session.win = null
  persistSession()
  attempt = null
  result = null
  playerScreen = 'landing'
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  show('landing')
}

function startPlayer() {
  session.playerId = makeId()
  queueRecords({ type: 'player', id: session.playerId })
  show('select')
}

function chooseGame(game) {
  if (!session.playerId) return
  session.win = null
  attempt = { id: makeId(), game, index: 0, score: 0, answer: null }
  queueRecords({ type: 'pick', id: attempt.id, playerId: session.playerId, game })
  show(game === 'quiz' ? 'quiz' : 'match-intro')
}

function finish(timedOut = false) {
  const { id, game, score } = attempt
  const maxScore = maximumScore(game)
  const needed = pointsToWin(maxScore)
  const won = score >= needed
  result = { id, game, score, maxScore, needed, won, timedOut }
  session.win = won ? result : null
  prizeStatus = 'pending'
  prizeError = false
  queueRecords({ type: 'result', id, score })
  show(won ? 'win' : 'loss')
}

function answerQuestion(index) {
  if (attempt.answer !== null) return
  attempt.answer = index
  if (index === quiz.questions[attempt.index].answerIndex) attempt.score++
  const nextButton = '[data-action="next"]'
  paint(nextButton)
  root.querySelector(nextButton).scrollIntoView({ block: 'nearest' })
}

function nextQuestion() {
  if (attempt.answer === null) return
  if (attempt.index + 1 === quiz.questions.length) {
    finish()
    return
  }
  attempt.index++
  attempt.answer = null
  paint('h1')
  window.scrollTo(0, 0)
}

function randomTarget(count, previous = -1) {
  if (previous < 0 || count === 1) return Math.floor(Math.random() * count)
  const pick = Math.floor(Math.random() * (count - 1))
  return pick < previous ? pick : pick + 1
}

function startMatch() {
  attempt.tiles = [...match.tiles]
  attempt.target = randomTarget(attempt.tiles.length)
  attempt.deadline = performance.now() + match.seconds * 1000
  show('match')
}

function updateClock() {
  const remaining = Math.max(0, attempt.deadline - performance.now())
  if (remaining === 0) {
    finish(true)
    return false
  }
  document.querySelector('#match-time').textContent = Math.ceil(remaining / 1000) + 's'
  document.querySelector('#match-progress').value = remaining
  return true
}

function playTile(index) {
  if (!updateClock()) return
  const correct = index === attempt.target
  if (correct) attempt.score++
  attempt.index++
  if (attempt.index === maximumScore('match')) {
    finish()
    return
  }
  attempt.feedback = correct ? copy.matchHit : copy.matchMiss
  attempt.target = randomTarget(attempt.tiles.length, attempt.target)
  updateMatch(attempt)
}

function updateSaveNotice() {
  const notice = root.querySelector('.sync-notice')
  notice.hidden = !savingPaused
  notice.querySelector('[role="status"]').textContent = savingPaused ? copy.connectionError : ''
}

function updatePrizePanel() {
  const panel = root.querySelector('#prize')
  if (!panel) return
  const keepFocus = document.activeElement?.dataset.action === 'check-prize'
  root.querySelector('.result-message').hidden = prizeStatus === 'collected'
  panel.innerHTML = prizeView(result, prizeStatus, prizeError)
  if (keepFocus) panel.querySelector('button')?.focus({ preventScroll: true })
}

async function checkPrize() {
  if (screen !== 'win' || checkingPrize || isResultPending(result.id)) return
  const win = result
  checkingPrize = true
  try {
    const { collected } = await getPrize(win.id)
    if (win !== result) return
    prizeStatus = collected ? 'collected' : 'ready'
    prizeError = false
  } catch {
    if (win !== result) return
    prizeError = true
  } finally {
    checkingPrize = false
    if (win === result) updatePrizePanel()
    else if (screen === 'win') void checkPrize()
  }
}

async function loadStats() {
  const container = root.querySelector('#stats-data')
  const refresh = root.querySelector('[data-action="refresh"]')
  refresh.disabled = true
  container.setAttribute('aria-busy', 'true')
  try {
    container.innerHTML = statsView(await getRecords())
  } catch {
    const message = document.createElement('p')
    message.textContent = copy.statsError
    container.replaceChildren(message)
  } finally {
    refresh.disabled = false
    container.setAttribute('aria-busy', 'false')
  }
}

root.addEventListener('click', (event) => {
  const control = event.target.closest('button[data-action]')
  if (!control || control.disabled) return
  const { action, game, index } = control.dataset

  switch (action) {
    case 'home': goHome(); break
    case 'start': startPlayer(); break
    case 'select':
      session.win = null
      persistSession()
      show('select')
      break
    case 'pick': chooseGame(game); break
    case 'answer': answerQuestion(Number(index)); break
    case 'next': nextQuestion(); break
    case 'start-match': startMatch(); break
    case 'tile': playTile(Number(index)); break
    case 'retry': chooseGame(result.game); break
    case 'check-prize': void checkPrize(); break
    case 'refresh': void loadStats(); break
    case 'retry-save': void syncRecords(); break
  }
})

root.addEventListener('submit', async (event) => {
  if (event.target.id !== 'redeem-form') return
  event.preventDefault()
  const form = event.target
  const input = form.elements.code
  const button = form.querySelector('button')
  const status = root.querySelector('#redeem-status')
  const code = input.value.toLowerCase().replace(/[\s-]/g, '')
  status.classList.remove('redeem-status--success')
  if (!/^[0-9a-f]{16}$/.test(code)) {
    status.textContent = copy.redeemInvalid
    input.focus()
    return
  }

  status.textContent = ''
  button.disabled = true
  input.readOnly = true
  try {
    await redeemPrize(code)
    input.value = ''
    status.textContent = copy.redeemSuccess
    status.classList.add('redeem-status--success')
  } catch (error) {
    const messages = { prize_collected: copy.redeemDuplicate, prize_missing: copy.redeemMissing }
    status.textContent = messages[error.code] ?? copy.redeemError
  } finally {
    button.disabled = false
    input.readOnly = false
  }
})

window.addEventListener('hashchange', () => navigate(true))
window.addEventListener('online', syncRecords)
window.addEventListener('record-sync', ({ detail }) => {
  savingPaused = detail.paused
  updateSaveNotice()
  if (screen === 'win' && prizeStatus === 'pending' && !savingPaused) void checkPrize()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return
  if (screen === 'match') updateClock()
  if (screen === 'win') void checkPrize()
})

navigate(false)
void syncRecords()
