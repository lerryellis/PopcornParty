# PopcornParty — Project Notes

## Live URL
https://popcornparty-lerryellis-projects.vercel.app

## Stack
- Next.js 16 App Router (TypeScript, Tailwind v4)
- Custom Node.js + `ws` server for local dev (`server/index.ts`); room logic shared with Vercel in `lib/roomServer.ts`
- Vercel WebSocket via `upgradeWebSocket` from `@vercel/functions` (`app/api/ws/route.ts`)
- WebRTC for voice + P2P video (host's player is captured with `captureStream()` and sent as media tracks)
- Cloudflare R2 (S3-compatible) for video hosting in R2 mode

## Branding
- Gold `#FACC15`, Navy `#0F172A`, Red `#EF4444`
- Host = "Projectionist", Invite = "Ticket", Muted = "Shushed"
- Fun room IDs: adjective-noun-number (e.g. `cosmic-penguin-42`)

## Env Vars Required
```
CLOUDFLARE_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET_NAME
R2_PUBLIC_DOMAIN
NEXT_PUBLIC_R2_ENABLED=true
```

---

## ✅ Done

### Initial Build
- Full-stack Next.js app scaffolded from scratch (npm naming restriction workaround)
- Custom Node.js + Socket.io server for local dev
- WebRTC mesh for voice (audio streams via getUserMedia)
- P2P video via RTCDataChannel — host chunks file, guests reconstruct via MSE
- Cloudflare R2 integration: presigned PUT URLs, direct browser upload, `useR2Upload` hook
- In-memory room state with join/leave, signaling relay, play sync, chat broadcast

### UI
- Landing page: split-hero layout with live interactive preview (rotating captions, emoji reactions, voice crew strip)
- Party room: theater layout — full-height video stage, animated TV color-bar canvas placeholder
- Fun room names: adjective-noun-number combinations (30×30×90 = 81,000 possibilities)
- Horizontal voice crew strip (participant chips with speaking rings)
- Chat: floating bottom pill bar, fade-out cinema captions (4s), persistent log drawer (☰ toggle)

### Fixes & Hardening
- Tailwind v4 pipeline fix (`postcss.config.mjs` with `@tailwindcss/postcss`)
- Dark Reader hydration mismatch suppressed (`suppressHydrationWarning` on `<html>` and `<body>`)
- Dynamic Tailwind class purge fix (moved colors to inline `style={}`)
- Vercel WebSocket compatibility: replaced Socket.io with native WebSocket + `upgradeWebSocket`
- `upgradeWebSocket` API migration: updated to v3 event-listener signature
- Chat pill `overflow-hidden` fix: removed from root container so pill floats correctly over video
- Solid borders removed from chat input and pill bar (replaced with translucent glass)

### Transport Mode Picker
- Users named "Ellis" (host only) see a P2P vs Cloudflare R2 picker on join
- All other names auto-select R2 based on `NEXT_PUBLIC_R2_ENABLED` env flag

### Deployment
- Vercel project created and connected to GitHub (`lerryellis/PopcornParty`)
- Vercel MCP authenticated and operational
- Production deployment live

---

## 🔜 Next Steps (Priority Order)

### 1. Persistent Sessions — Upstash Redis *(most critical)*
**Problem:** Vercel runs multiple serverless instances each with their own in-memory `rooms` Map. Two users on different instances never see each other, and all state dies on reconnect.

**Fix:**
- Provision Upstash Redis via Vercel Marketplace
- Replace in-memory `rooms` Map with Redis hashes
- Use Redis pub/sub to broadcast messages across instances
- Store chat history as Redis list per room (24h TTL)
- Store play state as Redis hash per room
- On reconnect, user gets full chat history + play state restored

### 2. Add Env Vars to Vercel
- R2 credentials (`CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, etc.) need to be added to the Vercel project so R2 mode works in production

### 3. WebRTC TURN Server
**Problem:** P2P WebRTC fails when users are behind strict NAT/firewalls (corporate networks, some mobile carriers). Currently only STUN is configured.

**Fix:** Add a TURN server (Twilio Network Traversal, Metered TURN, or self-hosted coturn). Without this, P2P mode will silently fail for a portion of users.

### 4. Guest Video Reconnect
If a guest disconnects mid-stream and rejoins, the MSE buffer has no memory of where the stream was. They get a blank screen.

**Fix:** When a guest reconnects, host should re-send a keyframe chunk from the current timestamp so MSE can resume without starting over.

### 5. Host Controls UI
- Play/pause sync is wired but there's no visible control bar for the host
- Add: seek bar, play/pause button, volume, fullscreen toggle
- Guests see a read-only overlay; only host can control playback

### 6. Room Link Sharing
- After creating a room, show a shareable link/code that guests can click directly
- Copy-to-clipboard button on the party page header
- Optional: QR code for mobile sharing

### 7. Viewer Count & Presence
- Show how many people are watching in real time
- Show who just joined/left with a brief toast notification
- Idle timeout: auto-remove guests who go silent for >10 min

### 8. Mobile Responsiveness
- Theater layout is desktop-first; needs testing and fixes on mobile
- Voice crew strip may overflow on small screens
- Chat pill input needs larger tap targets on touch

### 9. Custom Domain
- Point a real domain (e.g. `popcornparty.app`) to the Vercel project
- Add SSL (Vercel handles automatically)

### 10. R2 Cleanup on Session End
- `/api/r2-delete` route exists but is not called automatically when a party ends
- Wire up: host leaving → DELETE request → R2 object removed
- Prevents storage accumulation from abandoned sessions

### 11. Auth / Invite Codes (longer term)
- Currently anyone who knows a room ID can join
- Add optional password protection per room
- Or generate single-use invite tokens (the "Ticket" concept from the branding)

### 12. Recording / Clip Sharing (longer term)
- Let the host record a short clip from the stream and share it
- Requires MediaRecorder API on host side + upload to R2
