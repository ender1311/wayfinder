window.__CONTENT = {
        title: "Custom QR",
        subtitle: "Turn any web link into a trackable QR code, with smart device routing.",
        steps: [
          { title: "Paste your link", desc: "Everyone lands here by default.",
            ui: { type: "field", label: "Main URL *", value: "yourchurch.org/easter", focus: true } },
          { title: "Route by device (optional)", desc: "Send iPhone and Android users somewhere different.",
            ui: { type: "grid", fields: [
              { label: "iOS URL", value: "App Store" },
              { label: "Android URL", value: "Play Store" } ] } },
          { title: "Name your campaign", desc: "A campaign and channel let you track every scan.",
            ui: { type: "grid", fields: [
              { label: "Campaign *", value: "2026-easter" },
              { label: "Channel", value: "print" } ] } },
        ],
        payoff: {
          title: "Your QR code is ready", desc: "Copy the link, open it to test, or download the PNG.",
          ui: { type: "output", link: "go.bible.com/2026-easter",
            buttons: [ { label: "Copy" }, { label: "Open" }, { label: "Download PNG", primary: true } ] }
        }
      };
