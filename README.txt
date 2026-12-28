SquadClash - Live Sketch Sprint and Bluff Battle
Double-click Play.cmd and leave the server window open. Open http://127.0.0.1:4176/
For Sketch Sprint choose Create private room and share the lobby link with friends on the same private Wi-Fi. Guests open the link, enter a nickname and click Join room. For testing on one laptop use a fresh tab for each player.
One player picks a word and draws for 75 seconds. Everyone else guesses from the first stroke. No need to submit a drawing. Correct answers are hidden until the reveal. Fast guesses earn up to 200 points. Each correct guess earns the artist 50. Each player draws twice.
Select + Add bot or Remove bot in the lobby. Play with a bot opens a room with one bot included. The bot compares visible strokes to 33 simple outline templates and draws on its turn. It may be wrong and may not recognize complex sketches. Rooms with the bot use the smaller word list. Human rooms use the full deck.
Bluff Battle needs three people, or select Practice with 2 bots. Practice.html is a standalone Bluff Battle demo.
Windows Firewall or Wi-Fi isolation may prevent other devices joining. Use a trusted network. Rooms are held in memory until the server stops or the room expires.
Node.js 20+, no npm install. Run node server.js to start without a browser. Run node test.js, node practice.test.js, node sketch.test.js and node live.test.js to test.

Render deployment
Use a single Node web service from the repository root on main. Set the build
command to npm test and the start command to npm start. No packages are needed.
Render supplies PORT and RENDER_EXTERNAL_URL. Sketch Sprint uses the public
URL for room links on Render and retains local Wi-Fi links on a laptop.
Use the same service for the frontend and backend. Room state stays in
memory and is lost when the service restarts, spins down or redeploys.
