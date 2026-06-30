window.__CONTENT = {
        title: "Audio Bible",
        subtitle: "Build audio Bible links for a whole campaign, in many languages at once.",
        steps: [
          { title: "Choose your passage", desc: "Set the book, chapter, and verses.",
            ui: { type: "grid", fields: [
              { label: "Book", value: "Psalms" },
              { label: "Chapter", value: "23" },
              { label: "Verse / range", value: "1–6" } ] } },
          { title: "Turn on audio", desc: "This makes the link open in listening mode.",
            ui: { type: "toggle", label: "Include audio = true", on: true } },
          { title: "Pick your languages", desc: "Select many at once with Top, Core, or All.",
            ui: { type: "chips", items: ["Top", "Core", "All", "English", "Español", "Português"], active: ["Top", "English"] } },
        ],
        payoff: {
          title: "Ready for Braze", desc: "Copy the Liquid and paste it straight into your campaign.",
          ui: { type: "snippet", lines: [
            '<span class="k">{% case</span> language <span class="k">%}</span>',
            '&nbsp;&nbsp;<span class="k">{% when</span> <span class="v">"es"</span> <span class="k">%}</span> bible.com/audio/es',
            '&nbsp;&nbsp;<span class="k">{% else %}</span> bible.com/audio/en',
            '<span class="k">{% endcase %}</span>' ] }
        }
      };
