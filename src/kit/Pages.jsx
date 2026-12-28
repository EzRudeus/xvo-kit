import React from "react";
import { Sun, Moon, Monitor } from "lucide-react";
export function FAQ() {
  return (
    <section className="faq">
      <h2>Frequently asked questions</h2>
      {[
        [
          "What is XVO Kit?",
          "A collection of browser tools for images, video, documents, data and everyday calculations. Open a category or press Ctrl K to search.",
        ],
        [
          "Is it free?",
          "Yes. You can use the tools without an account, subscription or watermark.",
        ],
        [
          "Where do my files go?",
          "They stay in this tab while you work. Download a result before changing tools. Files and results are not saved to your profile.",
        ],
        [
          "Why does a format work on one device and not another?",
          "Video encoding and decoding depend on the codecs in your browser. Try a recent desktop browser if your file will not open.",
        ],
        [
          "What does the browser remember?",
          "Your theme, starred tools, recent tool IDs and any image recipe you explicitly save. You can clear these in Settings.",
        ],
        [
          "Who built XVO Kit?",
          "Rudy, an independent developer. Send feedback using the Contact link in the Browse menu.",
        ],
      ].map(([title, copy]) => (
        <div key={title}>
          <h3>{title}</h3>
          <p>{copy}</p>
        </div>
      ))}
    </section>
  );
}
export function Privacy() {
  return (
    <section className="reading">
      <div className="hero privacy">
        <div>
          <small>● PRIVACY</small>
          <h1>
            Local files.
            <br />
            <span>Your control.</span>
          </h1>
          <p>
            Open a file here and process it on this device. No account or cloud
            workspace is needed.
          </p>
        </div>
      </div>
      <h2>Working with files</h2>
      <p>
        Your browser reads the files you choose. Processing uses local
        JavaScript, WebAssembly and browser media APIs. XVO Kit does not send
        your documents or recordings to a processing service.
      </p>
      <h2>What gets saved</h2>
      <p>
        Downloads are saved wherever you choose. The site remembers your display
        preferences, starred tools, recent tool IDs and optional resize settings
        in this browser. It does not keep copies of your files.
      </p>
      <h2>Network and permissions</h2>
      <p>
        Vercel serves the site and its tool modules. The HTTP Client sends your request URL, headers and body directly to the endpoint you choose when you select Send request. Camera, microphone and
        screen capture require your permission. Only run code you trust in the
        playgrounds.
      </p>
      <a className="browse" href="#settings">
        Manage settings →
      </a>
    </section>
  );
}
export function Settings({
  theme,
  change,
  remember,
  rememberChange,
  history,
  save,
}) {
  return (
    <section className="reading">
      <h1>Settings</h1>
      <p>Preferences apply to this browser only.</p>
      <h2>Appearance</h2>
      <div className="row themes">
        {[Sun, Moon, Monitor].map((Icon, i) => {
          const choice = ["light", "dark", "system"][i];
          return (
            <button
              aria-pressed={theme === choice}
              key={choice}
              onClick={() => change(choice)}
            >
              <i />
              <Icon size={15} />
              {choice}
            </button>
          );
        })}
      </div>
      <h2>History</h2>
      <p>
        Remember recently opened tools. File contents, thumbnails and names are
        never saved.
      </p>
      <div className="row">
        <button
          role="switch"
          aria-checked={remember}
          onClick={() => {
            rememberChange(!remember);
            if (remember) history([]);
          }}
        >
          Recent tools · {remember ? "On" : "Off"}
        </button>
        <button onClick={() => history([])}>Clear recent</button>
      </div>
      <h2>Local preferences</h2>
      <button
        onClick={() => {
          if (
            confirm(
              "Clear saved tools, history and preferences on this device?",
            )
          ) {
            history([]);
            save([]);
            change("light");
            rememberChange(true);
            try {
              localStorage.removeItem("xvo:recipe");
            } catch {}
          }
        }}
      >
        Reset preferences and favorites
      </button>
    </section>
  );
}
