# Get a Quote — Step-by-Step Wizard — `/get-quote`
> Marketing goal: Maximum form completions. Zero friction. Feels like a conversation, not a form.

---

## Design Philosophy

**Problem with traditional forms:** One long page with 15 fields = overwhelming = abandoned.

**Our approach:** Wizard with 5 micro-steps. Each step has 1–2 inputs max.
- Progress bar visible at all times (reassures user how close they are)
- No required text typing in early steps — click cards or buttons only
- Personal contact info is the LAST step (trust is built first)
- Every step has a friendly headline (not "Step 3 of 5")
- Mobile-first layout

---

## Overall Wizard Flow

```
Step 1: What do you need? (Service category)
  ↓
Step 2: Tell us more (Context chips — based on Step 1)
  ↓
Step 3: What's your timeline?
  ↓
Step 4: What's your budget?
  ↓
Step 5: How do we reach you?
  ↓
Confirmation Screen
```

---

## Progress Bar Design

```
[●─────────────────] Step 1 of 5
[●●────────────────] Step 2 of 5
[●●●───────────────] Step 3 of 5
[●●●●──────────────] Step 4 of 5
[●●●●●─────────────] Step 5 of 5
```

Color: Blue fill, grey unfilled. Label: "Step X of 5 — almost there!"

---

## STEP 1 — "What do you need?"

**Friendly heading:** "Let's start simple — what are you looking for?"
**Sub-text:** "Pick the one that fits best. You can always add more detail later."

**4 large clickable cards (icon + title + 1-line description):**

```
┌─────────────────────────────┐   ┌─────────────────────────────┐
│  🔌                          │   │  🤖                          │
│  Hardware & Electronics      │   │  Software & Automation       │
│  PCB, 3D design, simulation  │   │  RPA, Python, Excel, scraping│
└─────────────────────────────┘   └─────────────────────────────┘

┌─────────────────────────────┐   ┌─────────────────────────────┐
│  🏭                          │   │  💻                          │
│  Industry Integration        │   │  Web & App Development       │
│  Robots, AMR, SCADA, machines│   │  Websites, web apps, mobile  │
└─────────────────────────────┘   └─────────────────────────────┘
```

**Also add:** "Not sure yet? → Help me decide" (routes to contact/discovery call)

**Behavior:** Clicking a card auto-advances to Step 2 (no "Next" button needed)

---

## STEP 2 — "Tell us a bit more" (Dynamic — changes based on Step 1)

**Friendly heading:** "What's the main challenge you want to solve?"
**Sub-text:** "Pick all that apply."

### If Step 1 = Hardware & Electronics:
Chips (multi-select):
- [ ] PCB design (new from scratch)
- [ ] PCB fabrication & assembly
- [ ] 3D product / enclosure design
- [ ] Simulation or stress testing
- [ ] Need firmware / embedded code too
- [ ] Redesign / improve existing hardware
- [ ] I have an idea but don't know where to start

### If Step 1 = Software & Automation:
Chips (multi-select):
- [ ] Automate repetitive data/Excel work
- [ ] Build a Power Automate / Power Apps flow
- [ ] Create a Power BI dashboard
- [ ] Scrape data from websites
- [ ] Connect two software systems together
- [ ] Python / AHK automation script
- [ ] Web browser automation (Selenium)
- [ ] Something else (I'll describe it)

### If Step 1 = Industry Integration:
Chips (multi-select):
- [ ] Install/integrate an AMR or AGV
- [ ] Connect machines to each other
- [ ] Set up PLC / SCADA system
- [ ] Install / commission a robot arm
- [ ] Add machine vision / inspection
- [ ] Build a production monitoring dashboard
- [ ] I need a site survey first

### If Step 1 = Web & App Development:
Chips (multi-select):
- [ ] Business website / landing page
- [ ] Custom web application
- [ ] Internal tool / admin dashboard
- [ ] Mobile app (Android / iOS)
- [ ] API integration / third-party connection
- [ ] Redesign existing website

**Button:** [Next →]

---

## STEP 3 — "When do you need this?"

**Friendly heading:** "What's your timeline looking like?"
**Sub-text:** "No commitment yet — just helps us prioritize."

**4 large button options (single select):**

```
[ ⚡ ASAP — within 2 weeks ]
[ 📅 Within 1 month ]
[ 🗓 1–3 months ]
[ 🌀 Flexible — no fixed deadline ]
```

**Behavior:** Clicking auto-advances to Step 4

---

## STEP 4 — "What's your budget range?"

**Friendly heading:** "Any idea about your budget?"
**Sub-text:** "We work with all sizes. This just helps us suggest the right approach."

**5 range cards (single select):**

```
[ Under ₹20,000 / $250 ]
[ ₹20,000–₹60,000 / $250–$750 ]
[ ₹60,000–₹1,50,000 / $750–$1,800 ]
[ ₹1,50,000–₹5,00,000 / $1,800–$6,000 ]
[ Above ₹5,00,000 / $6,000+ ]
[ 💬 I'd rather discuss this ]
```

**Small note below:** "All quotes are fixed-price. No hourly surprises."

**Behavior:** Clicking auto-advances to Step 5

---

## STEP 5 — "How do we reach you?"

**Friendly heading:** "Last step — where should we send your quote?"
**Sub-text:** "We'll get back to you within 24–48 hours. No spam, ever."

**3 input fields only:**

```
Full Name *
[ ________________________ ]

Email Address *
[ ________________________ ]

Phone / WhatsApp (optional)
[ ________________________ ]
```

**Optional add-on (collapsed by default, expandable):**
```
▼ Want to add any extra details? (optional)
[ __________________________________________________ ]
[ __________________________________________________ ]
(textarea — max 300 chars — "Describe your project briefly")
```

**Submit Button:**
`[ Send My Request — It's Free → ]`

**Trust signals below button:**
```
🔒 Your info is safe   ·   📩 We reply within 48h   ·   ✅ No obligation
```

---

## CONFIRMATION SCREEN

**Heading:** "You're all set! 🎉"

**Body:**
```
Thanks, [First Name]!

We've received your request. One of our engineers will review your
requirements and get back to you within 48 hours — usually sooner.

Here's what you told us:
━━━━━━━━━━━━━━━━━━━━
Service: [Their Step 1 answer]
Needs:   [Their Step 2 chips]
Timeline: [Their Step 3 answer]
Budget:  [Their Step 4 answer]
━━━━━━━━━━━━━━━━━━━━

Keep an eye on your email at [their email].
```

**Two buttons:**
- [Browse Our Portfolio →] → /portfolio
- [Back to Home] → /

**Bonus:** Optionally show a "While you wait" section with 2–3 relevant blog posts or case studies

---

## Form State Logic

| State | Behavior |
|-------|----------|
| Step not yet reached | Greyed out in progress bar |
| Current step | Highlighted, active |
| Completed step | Check mark, clickable (user can go back) |
| Back button | Always available (except Step 1) |
| Validation | Only on Step 5 (name + email required) |
| Auto-advance | Steps 1, 3, 4 auto-advance on selection |
| Mobile | Full-screen card per step, large touch targets |

---

## URL / State Behavior

- URL updates on each step: `/get-quote/step-1`, `/get-quote/step-2` etc.
- Browser back button navigates to previous step (not away from page)
- On refresh, restores to last completed step (use localStorage)
- UTM params preserved through all steps (for ad tracking)

---

## Analytics Events to Track

```javascript
// Fire these events for conversion tracking:
quote_step_1_completed  { service_type: "hardware" }
quote_step_2_completed  { needs: ["pcb_design", "firmware"] }
quote_step_3_completed  { timeline: "within_1_month" }
quote_step_4_completed  { budget: "20k_60k" }
quote_submitted         { service, timeline, budget, source_utm }
quote_abandoned         { last_step: 3 }  // fire on page exit
```
