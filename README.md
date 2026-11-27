# Play & Win

A mobile web app for FunFest @ Downtown West, hosted by Harbour Point Community Club. Players can take the Fun Fact Quiz or play a 30-second round of Forest Match, then show their winning screen at the prize booth.

[Client brief](client-brief.pdf)

## Run locally

Use Node.js 20.19+ in the 20.x series, or Node.js 22.12 or later.

```sh
npm install
npm start
```

Open [Play & Win](http://localhost:5173/) on your computer. On a phone connected to the same Wi-Fi, open the **Network** URL that Vite prints. If the phone cannot connect, allow Node.js through the firewall or try a network that lets devices connect to each other. The app and server both start with `npm start`.

## Try it

1. Tap **Let’s play** and pick a game. The quiz awards one point per correct answer. Forest Match awards one point per correct match across up to ten rounds.
2. Score at least 80% to win. The default winning scores are 5 of 6 in the quiz and 8 of 10 in Forest Match. A loss offers a retry for the same game or a return to the game menu.
3. On a win, wait for the prize code. Staff enter it in **Event stats** and select **Mark as collected** when handing over the prize. The server accepts one redemption for each winning attempt.
4. Open [Event stats](http://localhost:5173/#admin) to see player and game-pick counts, wins and losses per game, and Final Screen views. Use the phone's Network URL with `/#admin` for access from another device.

## Your notes

### Where to change the settings

Edit [`src/config.js`](src/config.js), restart `npm start`, and reload the app. It holds the event names, screen text, quiz questions, pass percentage, and Forest Match timer and maximum score. Keep at least one question and give each question an `answerIndex` that starts at zero. Set the timer to a positive duration below 60 seconds and the maximum score to a positive whole number. The number of quiz questions determines its maximum score.

### How saving and loading works, and why JSON

The browser sends records when a player starts, picks a game, finishes an attempt, or opens a winning screen. Staff redemption is also recorded. Express stores these events in the same ignored file, `.play-and-win-records.json`, for every device. I chose JSON because it is easy to inspect and keeps each event’s fields together. The server serializes writes and replaces the file atomically so simultaneous phones can save without overwriting each other’s records. Requests that retry reuse the event ID. A tab keeps pending events temporarily in session storage and resends them after the server reconnects.

The admin screen fetches the saved events and calculates totals. Scores and the pass mark used for an attempt stay tied to its original settings when the configuration changes. To clear demo statistics for a new event, stop the app and archive the records file before restarting.

### Assumptions I made

- A player is counted when they tap **Let’s play**. Retries and other games from the menu belong to the same player. Returning to the landing screen and starting again creates a new player.
- A game pick is counted on selection, including retries. Wins and losses count completed attempts. A reload or return to a winning screen is another Final Screen view and keeps the original prize code.
- Each game needs a whole-number score, so the pass percentage rounds up to the next point when needed.

### What I prioritised and why

I prioritised getting both games working from the landing screen through to prize collection. I used large touch controls and labelled shapes so players can match by shape or text as well as colour. I then added shared records and prize codes so staff can see results and confirm redemptions from another device.

### What I left out and why

The demo is for a trusted local event network. I left staff sign-in and server-side verification of individual answers and taps out of scope. The server checks score limits and records one redemption per win.

### Time planned vs. time spent

No advance time estimate was recorded. The Codex-assisted implementation and browser checks took about 16 minutes.

### How I used AI

I used Codex to implement the games, data saving, and admin screen, run browser checks, and draft these notes. One suggestion was to keep the questions in the starter JSON file. We moved them into `src/config.js` so the organiser can edit the questions, scoring rules, and screen copy in one place. The forest illustration comes from the starter project, and the tiles and icons use CSS shapes and text symbols.

### Anything I’m unsure about

I checked phone-sized layouts in browser emulation and confirmed that separate browser sessions could save to the same server. I’d still test on a physical phone to check whether the event Wi-Fi allows it to connect to the host computer.

## Submission

The take-home asks for a public GitHub repository created from the template and an email to `chase@ransack.sg` with the link. The stated deadline is Sunday at 23:59.
