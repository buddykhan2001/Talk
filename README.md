# Talk

Anonymous worldwide chat: an Everyone room plus random 1-on-1 stranger chat with text, view-once pictures, voice notes and video calls.

## Run on your computer
1. Install Node.js 18 or newer.
2. In this folder run `npm install`, then `npm start`.
3. Open http://localhost:3000

## Put it online for free (Render)
1. Upload this folder to a new GitHub repository.
2. On render.com choose New, then Web Service, and pick that repository.
3. Build command: `npm install`. Start command: `npm start`.
4. Render gives you a public link like https://talk-xxxx.onrender.com. Share it with anyone.

## Notes
- Messages live in memory, so the Everyone room clears when the server restarts.
- Reports are written to `reports.log` on the server.
- Video calls use a free STUN server. Some mobile networks block direct calls; for those you need a TURN server (for example from Metered or Twilio) added to `iceServers` in `public/index.html`.
