import React, { useState, useEffect, useRef } from "react";

export default function HttpClient() {
  const [method, choose] = useState("GET"),
    [url, type] = useState(""),
    [headers, edit] = useState(""),
    [body, write] = useState(""),
    [result, show] = useState(null),
    [busy, setBusy] = useState(false);
  const pending = useRef(null);
  const hasBody = !["GET", "HEAD"].includes(method);
  useEffect(() => () => pending.current?.abort(), []);
  async function send(e) {
    e.preventDefault();
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    show(null);
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const dest = new URL(url);
      if (
        !["https:", "http:"].includes(dest.protocol) ||
        dest.username ||
        dest.password
      )
        throw Error("Enter an HTTP or HTTPS URL without embedded credentials.");
      const fields = new Headers();
      for (const line of headers.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const colon = line.indexOf(":");
        if (colon < 1) throw Error("Use one Name: value header per line.");
        fields.append(
          line.slice(0, colon).trim(),
          line.slice(colon + 1).trim(),
        );
      }
      const start = performance.now();
      const res = await fetch(dest, {
        method,
        headers: fields,
        body: hasBody && body ? body : undefined,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let content = "",
        bytes = 0,
        truncated = false;
      while (reader) {
        const { value, done } = await reader.read();
        if (done) break;
        const limit = 2 * 1024 * 1024 - bytes;
        content += decoder.decode(value.subarray(0, limit), { stream: true });
        bytes += Math.min(value.length, limit);
        if (value.length > limit) {
          truncated = true;
          await reader.cancel();
          break;
        }
      }
      content += decoder.decode();
      const elapsed = Math.round(performance.now() - start);
      let formatted = content;
      try {
        formatted = JSON.stringify(JSON.parse(content), null, 2);
      } catch {}
      show({
        status:
          res.status +
          " " +
          res.statusText +
          " · " +
          elapsed +
          " ms · " +
          bytes +
          " bytes" +
          (truncated ? " · preview truncated" : ""),
        headers: [...res.headers].map((v) => v.join(": ")).join("\n"),
        content: formatted,
      });
    } catch (err) {
      show({
        status: controller.signal.aborted
          ? "Canceled or timed out."
          : err instanceof TypeError
            ? "Check the URL, headers and browser network permissions. CORS and redirect restrictions apply."
            : err.message,
      });
    } finally {
      clearTimeout(timeout);
      pending.current = null;
      setBusy(false);
    }
  }
  return (
    <form onSubmit={send} autoComplete="off">
      <p className="notice">
        Network tool. Sending contacts the address you enter directly. Requests
        are not saved. Use endpoints you control or have permission to access.
      </p>
      <div className="row">
        <select
          aria-label="Method"
          value={method}
          onChange={(e) => choose(e.target.value)}
        >
          {["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <input
          type="url"
          required
          aria-label="Request URL"
          style={{ maxWidth: "100%", flex: "1 1 240px" }}
          placeholder="https://example.org/api"
          value={url}
          onChange={(e) => type(e.target.value)}
        />
        <button disabled={busy} className="primary">
          Send request
        </button>
        {busy && (
          <button type="button" onClick={() => pending.current.abort()}>
            Cancel
          </button>
        )}
      </div>
      <label>
        Request headers
        <textarea
          className="short"
          spellCheck={false}
          placeholder="Accept: application/json"
          value={headers}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      {hasBody && (
        <label>
          Request body
          <textarea
            spellCheck={false}
            value={body}
            onChange={(e) => write(e.target.value)}
          />
        </label>
      )}
      <div role="status">{busy ? "Sending…" : result?.status}</div>
      {result?.content !== undefined && (
        <>
          <details>
            <summary>Response headers</summary>
            <pre>{result.headers}</pre>
          </details>
          <pre>{result.content || "No response body"}</pre>
        </>
      )}
    </form>
  );
}
