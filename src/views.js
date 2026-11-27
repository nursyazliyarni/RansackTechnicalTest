import config, { maximumScore, pointsToWin } from './config.js'

const { copy, event, match, quiz } = config

export const games = ['quiz', 'match']

export function text(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token)
}

function heading(value, className = '') {
  return `<h1 class="${className}" tabindex="-1">${text(value)}</h1>`
}

function button(action, label, variant = 'primary') {
  return `<button type="button" class="button button--${variant}" data-action="${action}">${text(label)}</button>`
}

function gameIcon(game) {
  return game === 'quiz'
    ? '<span class="game-icon game-icon--quiz" aria-hidden="true">?</span>'
    : '<span class="game-icon game-icon--match" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
}

export function shell(content, screen) {
  const showStatsLink = ['landing', 'select', 'loss', 'win'].includes(screen)
  return `
    <div class="site">
      <header class="site-header">
        <button type="button" class="brand" data-action="home">
          <span class="brand-mark" aria-hidden="true">✦</span>
          <span class="brand-name">${text(event.name)}</span>
        </button>
        ${showStatsLink ? `
          <a class="stats-link" href="#admin">
            <span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>
            ${text(copy.staffLink)}
          </a>
        ` : ''}
        ${screen === 'admin' ? `<a class="stats-link" href="#">${text(copy.backToEvent)}</a>` : ''}
      </header>
      <main class="site-main screen--${screen}" id="main">${content}</main>
      <div class="sync-notice" hidden>
        <span role="status"></span>${button('retry-save', copy.retrySave, 'quiet')}
      </div>
      <footer class="site-footer">
        <span>${text(event.host)}</span>
        <span>${text(event.location)}</span>
      </footer>
    </div>`
}

export function landingView() {
  const [lead, accent] = copy.title
  return `
    <section class="hero">
      <div class="hero-content">
        <p class="eyebrow"><span aria-hidden="true"></span>${text(event.name)} @ ${text(event.location)}</p>
        <h1 class="hero-title" tabindex="-1">${text(lead)} <em>${text(accent)}</em></h1>
        <p class="hero-description">${text(fill(copy.invitation, { event: event.name }))}</p>
        ${button('start', copy.start)}
        <div class="hero-rules">
          <span>${text(fill(copy.gamesCount, { count: games.length }))}</span>
          <span>${text(fill(copy.passBadge, { percent: config.passMark }))}</span>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true"></div>
    </section>`
}

export function selectView() {
  const tags = {
    quiz: fill(copy.quizMeta, { count: quiz.questions.length }),
    match: fill(copy.matchMeta, { seconds: match.seconds }),
  }
  return `
    <section class="section-heading">
      ${heading(copy.gamesTitle)}
      <p>${text(fill(copy.gamesPrompt, { percent: config.passMark }))}</p>
    </section>
    <div class="game-grid">
      ${games.map((game) => `
        <button type="button" class="game-card game-card--${game}" data-action="pick" data-game="${game}">
          <span class="game-card-top">${gameIcon(game)}<span class="tag">${text(tags[game])}</span></span>
          <strong>${text(config[game].title)}</strong>
          <span class="game-card-description">${text(config[game].description)}</span>
        </button>
      `).join('')}
    </div>`
}

function gameHeader(game) {
  return `
    <div class="game-header">
      <span class="game-name">${gameIcon(game)} ${text(config[game].title)}</span>
      ${button('select', copy.backToGames, 'quiet')}
    </div>`
}

function scoreLabel(score) {
  return `<span class="score"><span>${text(copy.score)}</span> <strong>${score}</strong></span>`
}

export function quizView(attempt) {
  const { index, answer, score } = attempt
  const { question, options, answerIndex } = quiz.questions[index]
  const total = quiz.questions.length
  const answered = answer !== null
  const correct = answer === answerIndex
  const feedback = correct ? copy.correct : fill(copy.incorrect, { answer: options[answerIndex] })
  return `
    ${gameHeader('quiz')}
    <section class="game-panel">
      <div class="game-progress">
        <span>${text(fill(copy.quizProgress, { current: index + 1, total }))}</span>
        ${scoreLabel(score)}
      </div>
      <progress class="progress-bar" max="${total}" value="${index + Number(answered)}" aria-label="${text(fill(copy.quizProgress, { current: index + 1, total }))}"></progress>
      ${heading(question)}
      <div class="choices">
        ${options.map((option, optionIndex) => {
          const outcome = answered && getAnswerOutcome(optionIndex, answerIndex, answer)
          return `<button type="button" class="choice${outcome ? ' choice--' + outcome : ''}"
            data-action="answer" data-index="${optionIndex}" ${answered ? 'disabled' : ''}>
            <span class="choice-letter" aria-hidden="true">${optionIndex < 26 ? String.fromCharCode(65 + optionIndex) : optionIndex + 1}</span>
            <span>${text(option)}</span>
          </button>`
        }).join('')}
      </div>
      ${answered ? `
        <div class="quiz-next">
          <p id="quiz-feedback" class="feedback ${correct ? 'feedback--correct' : 'feedback--wrong'}" role="status">${text(feedback)}</p>
          <button type="button" class="button button--primary" data-action="next" aria-describedby="quiz-feedback">
            ${text(index + 1 === total ? copy.seeResult : copy.nextQuestion)}
          </button>
        </div>
      ` : ''}
    </section>`
}

function getAnswerOutcome(index, correct, selected) {
  if (index === correct) return 'correct'
  if (index === selected) return 'wrong'
  return ''
}

function shape(tile) {
  return `<span class="shape shape--${text(tile.shape)}" aria-hidden="true"></span>`
}

export function matchIntroView() {
  const total = maximumScore('match')
  return `
    ${gameHeader('match')}
    <section class="game-panel match-intro">
      <div class="tile-preview" aria-hidden="true">
        ${match.tiles.map(shape).join('')}
      </div>
      ${heading(match.title)}
      <p>${text(copy.matchRules)}</p>
      <p class="game-goal">${text(fill(copy.matchGoal, { needed: pointsToWin(total), total, seconds: match.seconds }))}</p>
      ${button('start-match', copy.startMatch)}
    </section>`
}

export function matchView(attempt) {
  return `
    ${gameHeader('match')}
    <section class="game-panel match-panel">
      <div class="game-progress">
        <span id="match-round"></span><span id="match-score">${scoreLabel(0)}</span>
      </div>
      <div class="timer-row">
        <span>${text(copy.timeLeft)}</span>
        <span id="match-time" role="timer" aria-live="off">${match.seconds}s</span>
      </div>
      <progress id="match-progress" class="progress-bar progress-bar--timer" max="${match.seconds * 1000}" value="${match.seconds * 1000}" aria-label="${text(copy.timeLeft)}"></progress>
      ${heading(copy.findMatch, 'match-heading')}
      <div class="target" id="match-target" aria-live="polite" aria-atomic="true"></div>
      <div class="tile-grid">
        ${attempt.tiles.map((tile, index) => `
          <button type="button" class="tile" data-action="tile" data-index="${index}">
            ${shape(tile)} <span>${text(tile.label)}</span>
          </button>
        `).join('')}
      </div>
    </section>`
}

export function updateMatch(attempt) {
  const total = maximumScore('match')
  const tile = attempt.tiles[attempt.target]
  document.querySelector('#match-round').textContent = fill(copy.matchProgress, { current: attempt.index + 1, total })
  document.querySelector('#match-score strong').textContent = attempt.score
  document.querySelector('#match-target').innerHTML = `
    ${shape(tile)} <strong>${text(tile.label)}</strong>
    ${attempt.feedback ? `<span class="sr-only">. ${text(attempt.feedback)}</span>` : ''}
  `
}

export function resultView(result) {
  const { game, score, maxScore, won, timedOut, needed } = result
  const message = won
    ? fill(copy.winInstructions, { event: event.name })
    : fill(copy.lossInstructions, { needed, total: maxScore })

  return `
    <section class="result-card ${won ? 'result-card--win' : ''}">
      <span class="result-icon" aria-hidden="true">${won ? '✦' : '↻'}</span>
      <p class="eyebrow">${text(config[game].title)}</p>
      ${heading(won ? copy.winTitle : copy.lossTitle)}
      <div class="result-score">
        <span>${text(copy.score)}</span>
        <strong>${text(fill(copy.resultScore, { score, total: maxScore }))}</strong>
      </div>
      ${timedOut ? `<p class="time-up">${text(copy.timedOut)}</p>` : ''}
      <p class="result-message">${text(message)}</p>
      ${won ? '<div id="prize" class="prize" role="status"></div>' : ''}
      <div class="result-actions">
        ${won ? button('home', copy.backToEvent) : button('retry', copy.tryAgain)}
        ${button('select', copy.backToGames, 'secondary')}
      </div>
    </section>`
}

export function prizeView(result, status, error) {
  const code = result.id.toUpperCase().match(/.{4}/g).join('-')
  if (status === 'pending') return error
    ? `<p class="feedback--wrong">${text(copy.prizeCheckError)}</p>${button('check-prize', copy.checkPrize, 'quiet')}`
    : `<p>${text(copy.prizePending)}</p>`
  return `
    <span>${text(copy.prizeCode)}</span>
    <strong class="prize-code">${text(code)}</strong>
    <span class="prize-state">${text(status === 'collected' ? copy.prizeCollected : copy.prizeReady)}</span>
    ${status === 'collected' ? '' : button('check-prize', copy.checkPrize, 'quiet')}
    ${error ? `<p class="feedback--wrong">${text(copy.prizeCheckError)}</p>` : ''}
  `
}

export function adminView() {
  return `
    <div class="section-heading admin-heading">
      <div>${heading(copy.staffTitle)}<p>${text(copy.staffIntro)}</p></div>
      ${button('refresh', copy.refresh, 'secondary')}
    </div>
    <div class="stats-data" id="stats-data" aria-live="polite"><p>${text(copy.loading)}</p></div>
    <section class="redeem-panel">
      <h2>${text(copy.redeemTitle)}</h2>
      <p id="redeem-hint">${text(copy.redeemHint)}</p>
      <form id="redeem-form">
        <label class="sr-only" for="redeem-code">${text(copy.prizeCode)}</label>
        <input id="redeem-code" name="code" type="text" inputmode="text" autocomplete="off"
          autocapitalize="characters" spellcheck="false" aria-describedby="redeem-hint"
          placeholder="ABCD-1234-EF56-7890" required>
        <button type="submit" class="button button--primary">${text(copy.redeem)}</button>
      </form>
      <p id="redeem-status" class="redeem-status" role="status"></p>
    </section>`
}

export function statsView(records) {
  const playerCount = records.filter(({ type }) => type === 'player').length
  const pickCount = records.filter(({ type }) => type === 'pick').length
  const wins = records.filter(({ type, won }) => type === 'result' && won).length
  const viewCount = records.filter(({ type }) => type === 'finalView').length
  return `
    <dl class="stat-grid">
      ${[[copy.players, playerCount], [copy.picks, pickCount], [copy.wins, wins], [copy.finalViews, viewCount]].map(
        ([label, count]) => `<div><dt>${text(label)}</dt><dd>${count}</dd></div>`,
      ).join('')}
    </dl>
    <div class="table-panel">
      <table>
        <caption>${text(copy.gameStats)}</caption>
        <thead><tr>${[copy.game, copy.picks, copy.wins, copy.losses].map(
          (label) => `<th scope="col">${text(label)}</th>`,
        ).join('')}</tr></thead>
        <tbody>
          ${games.map((game) => {
            const picks = records.filter((record) => record.type === 'pick' && record.game === game).length
            const results = records.filter((record) => record.type === 'result' && record.game === game)
            const gameWins = results.filter((record) => record.won).length
            return `<tr><th scope="row">${text(config[game].title)}</th><td>${picks}</td><td>${gameWins}</td><td>${results.length - gameWins}</td></tr>`
          }).join('')}
        </tbody>
      </table>
    </div>`
}
