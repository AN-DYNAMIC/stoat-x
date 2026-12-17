import { Server } from "@stoat/lib";

export function ServerBoostPerks(props: { server: Server }) {
  const perks = [
    { level: "Unlocked", title: "4K 60FPS & 1440p 60FPS Screen Sharing", desc: "High-bitrate LiveKit SFU streaming enabled for all members." },
    { level: "Unlocked", title: "24 Server Soundboard Slots", desc: "Upload and broadcast custom soundboard clips in any voice channel." },
    { level: "Unlocked", title: "Custom Server Tag & Badges", desc: "4-character server tag with custom badge and dual-tone colors." },
    { level: "Unlocked", title: "100 Custom Emoji & Sticker Slots", desc: "Static and animated emojis & stickers across channels." },
  ];

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "14px" }}>
      <div
        style={{
          padding: "16px",
          "border-radius": "10px",
          background: "linear-gradient(135deg, rgba(88,101,242,0.18) 0%, #0a0a0c 100%)",
          border: "1px solid #26272b",
        }}
      >
        <div style={{ color: "#f2f3f5", "font-weight": 700, "font-size": "16px" }}>
          {props.server.name} — Hina Boost Perks
        </div>
        <div style={{ color: "#949ba4", "font-size": "13px", "margin-top": "4px" }}>
          All Nitro-level server perks are unlocked by default with zero paywalls.
        </div>
      </div>

      <div style={{ display: "grid", "grid-template-columns": "repeat(auto-fill, minmax(240px, 1fr))", gap: "10px" }}>
        {perks.map((p) => (
          <div
            style={{
              padding: "12px 14px",
              "border-radius": "8px",
              background: "#0a0a0c",
              border: "1px solid #18191c",
              display: "flex",
              "flex-direction": "column",
              gap: "6px",
            }}
          >
            <span
              style={{
                "align-self": "flex-start",
                padding: "2px 6px",
                "border-radius": "4px",
                background: "#23a55a",
                color: "#ffffff",
                "font-size": "10px",
                "font-weight": 700,
              }}
            >
              {p.level}
            </span>
            <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "13px" }}>{p.title}</div>
            <div style={{ color: "#949ba4", "font-size": "12px" }}>{p.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
