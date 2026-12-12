# `@vebk/screen-video`

Official IOC multi-protocol video stream adapters for `@vebk/screen`'s `ScreenVideoWall` component.

- `createHlsVideoAdapter` — HLS (`hls.js` + Safari native HLS) with fatal error recovery & backoff reconnect
- `createFlvVideoAdapter` — HTTP-FLV (`flv.js` / `mpegts.js` compatible) with live low-latency reconnect
- `createWebRtcVideoAdapter` — Zero-dependency WebRTC / WHEP signaling adapter with ICE reconnect
- `createAutoVideoAdapter` — Protocol-detecting composite adapter routing `.m3u8` / `.flv` / `webrtc://` / native streams automatically

Heavy playback engines (`hls.js`, `flv.js`) are strictly optional `peerDependencies`.
