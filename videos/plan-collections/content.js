window.__CONTENT = {
        title: "Plan Collections",
        subtitle: "Browse YouVersion reading plans across every language, and save your favorites.",
        steps: [
          { title: "Choose a collection set", desc: "Pick one from the list, or enter its ID.",
            ui: { type: "list", items: [
              { label: "Christmas — set 17", sel: true },
              { label: "Easter — set 24" },
              { label: "New Year — set 31" } ] } },
          { title: "Filter by language", desc: "Search, or tap a preset to select several at once.",
            ui: { type: "chips", items: ["All", "English", "Español", "Português", "Français", "Top 10"], active: ["English"] } },
          { title: "Collections or Plans", desc: "Flip the view to see groupings, or the plans inside them.",
            ui: { type: "chips", items: ["Collections (5)", "Plans (142)"], active: ["Collections (5)"] } },
          { title: "Save it for later", desc: "Keep a set handy, or refresh it for the latest data.",
            ui: { type: "chips", items: ["Add to My List", "Refresh this set"], active: ["Add to My List"] } },
        ],
        payoff: {
          title: "Your library, organized", desc: "Your saved collections, ready in any language.",
          ui: { type: "list", items: [
            { label: "Christmas — 12 languages", sel: true },
            { label: "Easter — 9 languages", sel: true },
            { label: "New Year — 15 languages", sel: true } ] }
        }
      };
