window.__CONTENT = {
        title: "Deeplink Inventory",
        subtitle: "A menu of every place a link can open inside YouVersion.",
        steps: [
          { title: "Search or browse", desc: "Type to filter, or open a category.",
            ui: { type: "field", label: "Search deeplinks…", value: "passage", focus: true } },
          { title: "Pick a destination", desc: "Choose where the link should open.",
            ui: { type: "list", items: [
              { label: "Open a Bible version" },
              { label: "Open a passage", sel: true },
              { label: "Open a reading plan" } ] } },
          { title: "Fill in the details", desc: "Set the values the destination needs.",
            ui: { type: "grid", fields: [
              { label: "Version", value: "NIV" },
              { label: "Book", value: "Romans" },
              { label: "Chapter", value: "8" } ] } },
        ],
        payoff: {
          title: "Your tracked link is ready", desc: "Copy the URL, or download the QR code.",
          ui: { type: "output", link: "go.bible.com/romans-8",
            buttons: [ { label: "Copy URL" }, { label: "Create Branch Link", primary: true }, { label: "Download QR" } ] }
        }
      };
