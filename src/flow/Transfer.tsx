import { useState, useEffect, useRef } from 'react';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
const limit = 64 * 1024 * 1024;
function unpack(code: string) {
  if (code.length > 24000) throw Error();
  const raw = Uint8Array.from(atob(code), (x) => x.charCodeAt(0));
  const data = inflateSync(raw, { out: new Uint8Array(32768) });
  if (data.length >= 32768) throw Error();
  return strFromU8(data);
}
export default function Transfer() {
  const pc = useRef<RTCPeerConnection | null>(null),
    channel = useRef<RTCDataChannel | null>(null);
  const [shared, select] = useState<File>();
  const [code, set] = useState(''),
    [qr, image] = useState(''),
    [other, read] = useState(''),
    [status, say] = useState(''),
    [ready, connect] = useState(false),
    [result, receive] = useState<{ name: string; url: string }>(),
    [sending, busy] = useState(false);
  useEffect(
    () => () => {
      channel.current?.close();
      pc.current?.close();
    },
    [],
  );
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result],
  );
  function bind(link: RTCDataChannel) {
    if (channel.current) {
      link.close();
      return;
    }
    channel.current = link;
    link.binaryType = 'arraybuffer';
    let chunks: ArrayBuffer[] = [],
      size = -1,
      name = '',
      received = 0;
    link.onopen = () => {
      connect(true);
      say('Connected');
      image('');
      set('');
      read('');
    };
    link.onclose = () => {
      if (channel.current !== link) return;
      connect(false);
      say('Disconnected. Reopen Transfer to pair again.');
    };
    link.onmessage = (e) => {
      try {
        if (typeof e.data === 'string') {
          if (size !== -1) throw Error();
          const info = JSON.parse(e.data);
          if (
            !Number.isSafeInteger(info.size) ||
            info.size < 0 ||
            info.size > limit ||
            typeof info.name !== 'string'
          )
            throw Error();
          size = info.size;
          name = info.name.slice(0, 200).replace(/[^a-zA-Z0-9._ -]/g, '_') || 'file';
        } else {
          received += e.data.byteLength;
          if (!e.data.byteLength || received > size || chunks.length >= 4096) throw Error();
          chunks.push(e.data);
        }
        if (received === size) {
          receive({
            name,
            url: URL.createObjectURL(new Blob(chunks, { type: 'application/octet-stream' })),
          });
          say('Received ' + received + ' bytes');
          chunks = [];
          received = 0;
          size = -1;
        } else say('Receiving ' + Math.floor((received / size) * 100) + '%');
      } catch {
        link.close();
      }
    };
  }
  async function pair(start: boolean) {
    try {
      if (pc.current) {
        if (start || pc.current.signalingState !== 'have-local-offer') return;
        await pc.current.setRemoteDescription({ type: 'answer', sdp: unpack(other) });
        say('Connecting…');
        return;
      }
      const offer = start ? '' : unpack(other);
      const peer = new RTCPeerConnection({ iceServers: [] });
      pc.current = peer;
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'failed') say('Connection failed. Reopen on the same network.');
      };
      peer.onicecandidate = async (e) => {
        if (e.candidate || !peer.localDescription || peer !== pc.current) return;
        if (!peer.localDescription.sdp.includes('a=candidate:')) {
          peer.close();
          pc.current = null;
          channel.current = null;
          say(
            'No local route available. Check Wi-Fi and local network permissions or try another browser.',
          );
          return;
        }
        const value = btoa(String.fromCharCode(...deflateSync(strToU8(peer.localDescription.sdp))));
        set(value);
        say(start ? 'Share your code, then enter the reply.' : 'Return this code to the first device.');
        try {
          image(
            await (await import('qrcode')).toDataURL(value, { width: 480, errorCorrectionLevel: 'L' }),
          );
        } catch {
          image('');
        }
      };
      if (start) {
        bind(peer.createDataChannel('file'));
        await peer.setLocalDescription(await peer.createOffer());
      } else {
        peer.ondatachannel = (e) => bind(e.channel);
        await peer.setRemoteDescription({ type: 'offer', sdp: offer });
        await peer.setLocalDescription(await peer.createAnswer());
        read('');
      }
    } catch {
      say('Pairing failed. Reopen Transfer and check both codes and WebRTC support.');
    }
  }
  async function send(file: File) {
    const link = channel.current!;
    if (file.size > limit) return say('Choose a file up to 64 MiB.');
    busy(true);
    try {
      link.send(JSON.stringify({ size: file.size, name: file.name }));
      for (let i = 0; i < file.size; i += 16384) {
        while (link.bufferedAmount > 262144 && link.readyState === 'open')
          await new Promise((r) => setTimeout(r, 20));
        link.send(await file.slice(i, i + 16384).arrayBuffer());
        say('Sending ' + Math.floor((i / file.size) * 100) + '%');
      }
      say('Queued. Keep open until the other device confirms receipt.');
    } catch {
      link.close();
      say('Transfer interrupted.');
    } finally {
      busy(false);
    }
  }
  async function scan(f: File) {
    try {
      const bitmap = await createImageBitmap(f);
      const c = document.createElement('canvas'),
        scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      c.width = bitmap.width * scale;
      c.height = bitmap.height * scale;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0, c.width, c.height);
      bitmap.close();
      const result = (await import('jsqr')).default(
        ctx.getImageData(0, 0, c.width, c.height).data,
        c.width,
        c.height,
      );
      if (!result) throw Error();
      read(result.data);
    } catch {
      say('Could not read QR. Paste the code instead.');
    }
  }
  return (
    <section>
      <p>
        Open Transfer on both devices on the same Wi-Fi. Exchange codes only with a trusted device. No
        relay. Keep both windows open.
      </p>
      {!ready ? (
        <div className="flow-grid">
          <section>
            {!code && <button onClick={() => pair(true)}>Create pairing code</button>}
            <label>
              Other device’s code
              <textarea value={other} onChange={(e) => read(e.target.value)} />
            </label>
            <label>
              Read QR from photo
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files?.[0]) scan(e.target.files[0]);
                }}
              />
            </label>
            <button disabled={!other} onClick={() => pair(false)}>
              {code ? 'Connect' : 'Generate reply'}
            </button>
          </section>
          {code && (
            <section>
              <label>
                Your code
                <textarea readOnly value={code} onFocus={(e) => e.target.select()} />
              </label>
              {qr && <img src={qr} alt="Pairing code" />}
            </section>
          )}
        </div>
      ) : (
        <label>
          Choose a file to send immediately · 64 MiB max
          <input
            type="file"
            disabled={sending}
            onChange={(e) => {
              if (e.target.files?.[0]) send(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </label>
      )}
      {!ready && typeof navigator.canShare === 'function' && (
        <details>
          <summary>Use device sharing instead</summary>
          <input
            aria-label="File for device sharing"
            type="file"
            onChange={(e) => select(e.target.files?.[0])}
          />
          <button
            disabled={!shared}
            onClick={async () => {
              if (!shared) return;
              try {
                if (!navigator.canShare({ files: [shared] })) throw Error();
                await navigator.share({ files: [shared] });
              } catch (e) {
                if (!(e instanceof DOMException && e.name === 'AbortError'))
                  say('Device sharing unavailable for this file.');
              }
            }}
          >
            Open share menu
          </button>
        </details>
      )}
      <p role="status">{status}</p>
      {result && (
        <a download={result.name} href={result.url}>
          Save {result.name}
        </a>
      )}
    </section>
  );
}
