# Discovery interview

Load this file when interface-init sets up a project's design context, before the visual spec is generated, and again when the person asks to revise the strategy in an existing DESIGN.md. It covers what to learn from the codebase, what to ask the person, and how to turn the answers into the strategic sections of DESIGN.md that later design work reads.

## Read the codebase before asking

Ask only what the code cannot tell you. A question whose answer sits in the README spends the person's patience and shows that nobody looked. Before the first question, read the sources below and note each finding next to the path it came from.

- README, the docs folder, any product brief or pitch file: what the product is, who it names as users, stated goals.
- Package manifest and build config: framework, component and styling libraries, translation libraries (other languages in use), analytics packages (measures may already exist).
- Route or page files: which surfaces exist, and how many routes sit behind a login.
- Component folders, token files, custom properties on `:root`, theme files: whether a design system exists and whether a dark theme ships.
- Brand assets: logo and favicon files, font files, image folders.
- An existing DESIGN.md or legacy strategy file: any strategic subsection already written counts as answered.
- Accessibility signals: an accessibility lint plugin, skip links, `prefers-reduced-motion` and `prefers-color-scheme` queries, an accessibility statement page. Check with `grep -rn "prefers-reduced-motion\|prefers-color-scheme\|skip-link\|aria-" src`.

Form a register hypothesis from the routes and content. App shells, dashboards, settings, sign-in, forms and tables point to `product`. Landing pages, marketing sections, blog, hero blocks, pricing and scroll-driven sections point to `brand`, which is the showcase register: a page people visit to be persuaded or impressed. When both kinds exist, name the surface that looks primary and the evidence for it, so the first question can ask the person to confirm.

The scan is done when every topic below has either a finding with a file path or the note "no evidence in code".

## Topics and why each is asked

Ask about six topics. Leave colors, fonts, radii and spacing out of the interview: the `ai-design-dot-md` skill extracts those from code or creates them, and asking about them twice wastes a round.

### Register

Ask this first, because it changes how every later answer is read: character words, users and anti-references mean different things for a tool people operate all day and for a page they visit once. DESIGN.md holds one default register, recorded as the bare value `product` or `brand`. A mixed site records its primary surface, and later tasks may decide per page. If the person cannot decide, record `product`, because product rules fail safe: a restrained landing page still works, and a theatrical settings page does not.

### Users and their context of use

Ask who uses the product, on which device, where, how often, under what time pressure, and what they use today instead. These answers set density, target size, text size and how much the interface may explain, so a person checking a dashboard at a desk forty times a day gets different defaults from a first-time visitor on a phone. For `product`, also ask for the main task on each key screen. For `brand`, ask what the visitor should do after the visit and what reaction should lead them there.

### The job the product does

Ask what changes for the user when the product works. Write the answer as an outcome (see "Frame the goal as a behavior change"). Later work judges each screen by whether it moves that behavior, and a review needs it as the yardstick.

### Brand character as observable traits

Adjectives such as friendly, bold or professional give a later agent nothing to check. Take the person's words, then turn each into one to three traits that show in the interface, each with a check. Confirm every number with the person, because the number is your proposal until they agree.

| Word given | Observable trait | Check |
| --- | --- | --- |
| calm | one filled button per view, interactive motion at 200 ms or less | count filled buttons in a screenshot; grep transition durations |
| direct | button labels are verbs, interface sentences under about 15 words | grep button text; count words in error and empty-state copy |
| expert | tables show at least 15 rows at 1280 x 800 without scrolling | measure row height in the browser |
| warm | copy addresses the user as "you", photos of people over illustration | read copy strings; list image assets |

For each character word, also note how feedback should sound: playful words allow small flourishes on success, calm words keep feedback quiet and brief, bold words allow strong contrast and fast motion. Record it with the trait.

Ask for one or two references: a product, place or object the person wants this to feel closer to, and the specific thing about it they mean. Record the reason with the name, because a name alone gets copied wholesale.

### Things the design must not resemble

Ask what the design must never look or feel like: a competitor, a style, a mood. Record the answer in the person's own words. These anti-references are the hard limit for later work, and a later flow checks them before it departs from the current look. Ask once which surface each one applies to, since an anti-reference about the pricing page should not block changes to the settings page.

### Priorities and non-goals

Ask the person to rank what matters most and cut the list to three or fewer, then ask what the product deliberately will not do (features, audiences, platforms). Record both under Users & Purpose as "Priorities" and "Not doing". A later request that matches a non-goal gets flagged back to the person, not built.

### Accessibility needs

Ask for the conformance level the project targets, known needs among its users (low vision, color-vision deficiency, motor limits, vestibular sensitivity, screen reader use, cognitive load), and any legal requirement. Treat the result as a floor that every design must meet, because failing it excludes people; a floor is not something to test. If the person has no target, record this default floor and label it as a default: text contrast at least 4.5:1, large text and control boundaries at least 3:1, every control reachable and operable by keyboard with a visible focus indicator, and movement removed under reduced motion.

## How to ask

Ask two or three questions per turn, then stop and wait for the answer. Longer batches get one-line answers to every question.

1. Round one: register, users and context, the job.
2. Round two: character and references, anti-references, accessibility.
3. A third round only for follow-ups on answers that stayed generic.

Lead each question with the hypothesis from the code as option A, offer two to four concrete options, and leave room for a free answer. Use the harness's structured-question tool if it has one; otherwise ask in chat and end the turn. Skip any topic the code or an existing DESIGN.md already answers, and say which file answered it. Hold at least one real round even when the code answers a lot, unless the docs answer every topic, because strategy written from the task prompt alone is a guess presented as the owner's intent.

Sample questions, to adapt:

- "Most routes sit behind a login under /app, plus one landing page. Should DESIGN.md treat the project as A) a tool people operate repeatedly, B) a marketing site, or C) something else?"
- "Who opens this most often? A) staff on a desktop during a shift, B) customers on a phone, C) someone else. Roughly how many times a week?"
- "Name one product you want this to feel closer to, and the one thing about it you mean."
- "Is there anything this must never look like? A site, a style, a feeling. Which pages does that apply to?"

When an answer is generic, ask one follow-up for an observable trait or a reference. If it stays generic, record it as given and mark the derived traits unverified.

Stop the interview when the register is confirmed and each other topic is answered or deferred by the person in words, or after three rounds. Record anything left as `TBD` with the question that would settle it; the person can revise later, and a fourth round costs more goodwill than it gains.

## State assumptions with their evidence

After the last round, and before any design proposal, write the assumption list. Unstated assumptions get built into the design and only surface after launch, so put them where the person can correct them.

Split the list in two. Product assumptions concern the business and delivery: people return weekly, most use happens on phones, content arrives in three languages. User assumptions concern people: who they are, what they do today, what they want, what stops them. Give every item a status and a source.

- `verified`: the person stated it, or a file proves it (the theme folder contains a dark theme).
- `unverified`: inferred from code or docs, or proposed by you. Code shows what was built, never who uses it, so an inference about users stays unverified.
- Source: `answer: round 2`, `code: src/routes/app`, `inferred from: README`, or `default`.

Decisions the person has already made go on a separate line headed "Given". Do not test a given; record it as a constraint, because a staged test of a settled choice only produces a justification.

Mark each unverified item high or low on damage if wrong. The items that are both unverified and high-damage feed the hypotheses below.

## Frame the goal as a behavior change

Write the job as a change in what people do. "Add saved filters" is an output. "Returning analysts reach the report they check every morning in one step instead of four" is an outcome. Test the sentence: it names who, what they do differently, and how anyone would notice. If it ends in a feature noun, rewrite it.

## Write one to three design hypotheses

A hypothesis turns the outcome into a bet that later work can prove wrong. Write one to three, starting with the high-damage unverified assumptions. Each has four parts:

1. The expected result, with a number, a time window, and the baseline if one exists.
2. The group of people.
3. The action they take.
4. The design change that enables the action.

Shape: "First-time visitors on phones complete sign-up within 2 minutes, down from a median of about 4, once the form asks for email only and defers profile fields until after the first use."

A hypothesis is falsifiable when, before any result is seen, it fixes the one primary measure, the pass threshold, the fail threshold, where the data comes from, and the date to read it. Choosing the measure after seeing data, or accepting "it feels better" as a pass, turns the test into a rationalization.

Split a hypothesis that bundles several design changes into sub-hypotheses that can each fail alone. Write the rule for mixed results before reading any: keep the parts that passed, change or drop the parts that failed, and never call the whole a pass.

Choose the primary measure by these checks, because a measure the design cannot move teaches nothing:
- It moves within the test window. When the real outcome is slow (retention, revenue), pick an earlier measure that tracks it and name the link.
- The design change can plausibly cause it, and a result either way would change the next step.
- It fits the claim: task success or time for ease, adoption for discovery, repeat use for habit, satisfaction only when feelings are the claim.
- Reject counts that only rise (total sign-ups, page views): they cannot fail.
- Without a baseline, the first step is to measure one on the current design, or to ask the person for a rough figure labeled as their estimate.
- Pair the number with two or three observed sessions, because a number says that behavior changed and not why.
- Ask the person to split the result by the group named in the hypothesis, since an average can hide a group that got worse.

Evidence ranks from weakest to strongest: a stated opinion; observed behavior with a prototype; real use where real value is delivered; measured behavior in the live product. Record which rank a later check reached.

For each hypothesis, name the smallest check that could answer it and why a cheaper one would not. From cheapest: count steps by walking the flow in the browser; show the person a running prototype and watch them use it; read existing analytics if the manifest lists an analytics package; ask the person to watch real users. You cannot recruit users or buy traffic, so when a hypothesis needs either, say so and leave the check to the person. Match the rung to the question and climb only when a lower rung cannot answer it:
- Paper sketch or static screens: is the idea understood? Wrong when the question is about timing or feel.
- Clickable prototype: can people finish the task? Wrong when value, not usability, is in doubt.
- Manual service, where a person performs the backend by hand: do people want the outcome? Wrong at volume or when it needs speed.
- Demand page that offers the thing before it exists: will people ask for it? Say openly on the page that it is a test, and offer a way out.
- A/B test on live traffic: which of two versions moves the measure? Wrong with little traffic, because small numbers cannot separate the versions.

Advise the person on sample size: about 5 people for observed usability, about 20 for a preference, and over 1000 per version for an A/B test. Fewer gives a direction, not a result. Test with real users, not colleagues. Use neutral prompts that name the task and not the answer ("find the report from last week", never "see how easy the filter is"), and read raw notes before any summary.

The check passes when a stranger could read the hypothesis and say which observed result would count against it.

## Describe provisional user types

When no user research exists, write one to three user types from behavior and constraints, never from age or job-title clichés. Put "(provisional)" in each heading. End each type with a basis line: what the person based it on (support mail, analytics, interviews, their own judgment), or the file it was inferred from. Each type gets these lines:

- Goal: what they came to get done.
- Context: device, place, time pressure, frequency of use.
- Current workaround: what they do today without the product.
- Constraints: accessibility needs, language, connection quality.
- Exit trigger: what makes them leave.

Label every line `known` (the person told you, or you saw it in data) or `assumed`, and give each assumed line the cheapest check that would confirm it. Later output must never present an assumed line as fact, because these types will be read as research by anyone who did not see them written.

## Record the results in DESIGN.md

The `ai-design-dot-md` skill writes the visual layer. Add the strategic layer as subsections of Overview, after its prose, and change nothing else in the file's structure.

- Register: the bare value `product` or `brand`.
- Users & Purpose: the outcome sentence, the provisional user types, the assumption list with status and source, the Given line, and the hypotheses with their checks. Use level-four headings inside the subsection where needed.
- Brand Personality: each character word with its observable traits and checks, and the references with their reasons.
- Design Principles: three to five strategic principles drawn from the outcome and users, each a decision between two reasonable options, such as "speed for the repeat user over discoverability for the first-time visitor". Visual rules belong in the visual sections.
- Accessibility & Inclusion: the target, the known needs, and the floor, labeled default when it is one.

Under each hypothesis in Users & Purpose, keep a results line: `Result:` the measure read against the thresholds and the evidence rank reached, `Decision:` ship, change or drop, `Date:`. Write `Result: not read yet` until it exists. A hypothesis that failed means the work is dropped or redesigned, not deferred.

Copy every anti-reference word for word into Do's and Don'ts as a Don't. Where the person named a surface, append `(applies to: <surface>)` after their words, so a later flow can tell a page-specific limit from a general one. Anti-references get no Overview subsection.

Write `TBD: <what is missing>, ask <whom>` for any gap, and keep strategic content out of the frontmatter. Do not add, rename or reorder top-level sections, because other tools read them by position and name. The companion JSON file mirrors these sections; it is covered in references/sidecar.md.

## When no person is available

This applies to unattended runs, and to a person who says to go ahead without answering.

1. Run the codebase scan as usual.
2. Register: record the inferred value, marked unverified, with the paths behind it.
3. Users & Purpose: write what the docs and routes support. Mark every line unverified with its source as a file path (`index.html`, `src/routes/pricing`), one per line; "the page" or "the code" is not a source. Write no hypotheses; an outcome nobody confirmed gives them nothing to test.
4. Brand Personality: write no character words. Record `TBD: brand character needs the owner's answer`. You may add the current interface's measured traits under the label "observed, not intended", since those are facts about what exists.
5. Anti-references: add none.
6. Accessibility & Inclusion: record the default floor, labeled default.
7. End the run with the open questions in asking order, so the next session can start the interview at round one.

Invented brand character is the failure to avoid here: once it sits in DESIGN.md, every later flow reads it as the owner's intent, and nothing in the file marks it as a guess.

## Done when

- Every topic has a finding with a path, an answer from the person, or a recorded deferral.
- Register is a bare `product` or `brand` value in Overview.
- Every assumption carries a status and a source, and givens sit on their own line.
- The outcome sentence names who, what they do differently, and how anyone would notice.
- Each hypothesis has its four parts, pre-set thresholds, and a smallest check; or, in an unattended run, there are none and the open questions are listed.
- Every provisional user line is labeled `known` or `assumed`.
- Every provisional user type ends with a basis line that names what the description rests on, in the person's terms (for example "Basis: support emails and the owner's judgment; no interviews"). "Source: answer" alone fails, because it hides how weak or strong the evidence is.
- Every anti-reference appears word for word in Do's and Don'ts.
- `grep -n "TBD" DESIGN.md` lists each gap, and no character words appear that the person did not give.
- The top-level sections match the generated file in name and order.
