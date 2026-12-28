SquadClash - Live Sketch Sprint and Bluff Battle
Double-click Play.cmd and leave the server window open. Open http://127.0.0.1:4176/
For Sketch Sprint choose Create private room and share the lobby link with friends on the same private Wi-Fi. Guests open the link, enter a nickname and click Join room. For testing on one laptop use a fresh tab for each player.
One player picks a word and draws for 75 seconds. Everyone else guesses from the first stroke. No need to submit a drawing. Correct answers are hidden until the reveal. Fast guesses earn up to 200 points. Each correct guess earns the artist 50. Each player draws twice.
Choose Play with bots or use the Bots selector in the lobby. The host can set 0 to 5 bots, up to 12 total players, and choose Easy, Normal or Hard for the room. Each bot uses a distinct drawing style and guess schedule. Bot rooms use 33 drawing templates, while human rooms use the full deck.
Use Pencil, Eraser or Bucket, or pick an outline or solid shape under Shapes. Drag from the center for a circle. Shapes preview locally until release. Choose a swatch or custom color and brush size. On narrow screens swipe the palette for more colors. Bucket fills connected regions. White space touching the page edge is protected against accidental flooding.
Players joining Sketch Sprint during a match watch until the next game. Refreshing an existing tab restores its current drawing and player session.
Bluff Battle needs three people, or select Practice with 2 bots. Practice.html is a standalone Bluff Battle demo.
Windows Firewall or Wi-Fi isolation may prevent other devices joining. Use a trusted network. Rooms are held in memory until the server stops or the room expires.
Node.js 20+, no npm install. Run node server.js to start without a browser. Run npm test for all six test suites.

Render deployment
Use a single Node web service from the repository root on main. Set the build
command to npm test and the start command to npm start. No packages are needed.
Render supplies PORT and RENDER_EXTERNAL_URL. Sketch Sprint uses the public
URL for room links on Render and retains local Wi-Fi links on a laptop.
Use the same service for the frontend and backend. Room state stays in
memory and is lost when the service restarts, spins down or redeploys.
