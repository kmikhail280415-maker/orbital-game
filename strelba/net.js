// Сеть: прямое соединение между браузерами (WebRTC через PeerJS)
const PREFIX = 'rubezh5x5-v1-';
function opts() {
  const q = new URLSearchParams(location.search), h = q.get('peerhost');
  const o = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
  if (h) { const [host, port] = h.split(':'); Object.assign(o, { host, port: +port || 9000, path: '/', secure: false }); }
  return o;
}
export function randomCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < 5; i++) s += A[Math.random() * A.length | 0];
  return s;
}
const errText = e => ({ 'peer-unavailable': 'Комната с таким кодом не найдена', 'network': 'Нет связи с сервером соединения', 'browser-incompatible': 'Браузер не поддерживает онлайн-игру', 'server-error': 'Сервер соединения недоступен', 'unavailable-id': 'Код занят' }[e && e.type] || ('Ошибка сети: ' + (e && (e.type || e.message) || e)));

export class HostNet {
  constructor(code, h) {
    this.h = h; this.conns = new Map(); this.code = code;
    this.peer = new window.Peer(PREFIX + code, opts());
    this.peer.on('open', () => h.ready(code));
    this.peer.on('error', e => h.error(errText(e), e.type));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
    this.peer.on('connection', c => {
      c.on('open', () => { this.conns.set(c.peer, c); });
      c.on('data', d => { if (!this.conns.has(c.peer)) this.conns.set(c.peer, c); h.data(c.peer, d); });
      const gone = () => { if (this.conns.delete(c.peer)) h.leave(c.peer); };
      c.on('close', gone); c.on('error', gone);
    });
  }
  broadcast(m) { for (const c of this.conns.values()) if (c.open) try { c.send(m); } catch (e) {} }
  send(id, m) { const c = this.conns.get(id); if (c && c.open) try { c.send(m); } catch (e) {} }
  close() { try { this.peer.destroy(); } catch (e) {} }
}
export class ClientNet {
  constructor(code, h) {
    this.h = h; this.ok = false;
    this.peer = new window.Peer(opts());
    const to = setTimeout(() => { if (!this.ok) h.error('Не удалось подключиться за 15 секунд. Проверьте код или сеть.'); }, 15000);
    this.peer.on('open', id => {
      this.id = id;
      this.c = this.peer.connect(PREFIX + code.toUpperCase(), { reliable: true, serialization: 'json' });
      this.c.on('open', () => { this.ok = true; clearTimeout(to); h.open(id); });
      this.c.on('data', d => h.data(d));
      this.c.on('close', () => h.closed());
      this.c.on('error', () => h.closed());
    });
    this.peer.on('error', e => { clearTimeout(to); h.error(errText(e)); });
  }
  send(m) { if (this.c && this.c.open) try { this.c.send(m); } catch (e) {} }
  close() { try { this.peer.destroy(); } catch (e) {} }
}
