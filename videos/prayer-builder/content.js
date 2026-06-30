window.__CONTENT = {
        title: "Prayer Builder",
        subtitle: "Write a prayer and share it as a link that opens inside the Bible app.",
        steps: [
          { title: "Choose your language", desc: "The prayer will display in this language.",
            ui: { type: "select", label: "Language", value: "English", focus: true } },
          { title: "Add a title", desc: "Keep it short and clear.",
            ui: { type: "field", label: "Prayer Title", value: "A Prayer for Peace", focus: true } },
          { title: "Write the prayer", desc: "Format it with the toolbar — bold, bullets, and more.",
            ui: { type: "editor", title: "A Prayer for Peace",
              toolbar: ["B", "I", "U", "•", "1.", "⌫"], lines: [94, 99, 88, 64] } },
          { title: "Track it (optional)", desc: "Add tracking so you can measure reach later.",
            ui: { type: "grid", fields: [
              { label: "UTM Source", value: "push" },
              { label: "UTM Medium", value: "push" },
              { label: "UTM Campaign", value: "good-friday" } ] } },
        ],
        payoff: {
          title: "Share your prayer", desc: "Copy the deep link, or create a short Branch link.",
          ui: { type: "output", link: "go.bible.com/prayer/peace",
            buttons: [ { label: "Copy Deeplink" }, { label: "Create Branch Short Link", primary: true } ] }
        }
      };
