# Interface copy

Use this file when writing or reviewing any words inside an interface: labels, buttons, links, errors, empty states, confirmations, status and loading text, help text, numbers and dates. Load it whenever a change adds or edits a user-visible string, and when a review finds unclear wording.

What each state must contain beyond its words is covered in `references/states.md`. If the project's design context sets a voice, casing or vocabulary, it wins over the defaults here.

## Before writing

- When the product already has strings, read the existing ones first and reuse their nouns, verbs and casing, because a second word for the same thing makes people wonder whether it is a second thing. Check: grep the string files or templates for the noun you are about to use and for its likely synonyms (delete, remove, trash; sign in, log in; settings, preferences), and confirm only one remains.
- Use "remove" only when the item still exists elsewhere and "delete" when it is gone, because the two promise different things.

## Labels and fields

- When using placeholder text, show a format example only ("e.g. 14 March 2026"), never an instruction or the label, because placeholder text vanishes as soon as typing starts and often fails contrast. Check: read every `placeholder` attribute; each is an example.
- When a field has constraints, state them in helper text under the field before input ("At least 10 characters, one number"), because people should learn the rule before they break it. Check: the helper text is visible before focus.
- When a control has a visible label, make that label the start of its accessible name, because voice-control users speak what they see. Check: read names in the accessibility tree.
- When an icon has a tooltip, name the action ("Delete") instead of the picture ("Trash can"), because the tooltip exists to say what happens. Check: read every `title` and tooltip string.
- Alt text states the information the image carries ("Sales rose 12% in March"), not a description of the picture. Check: grep for `<img` without `alt`.

## Titles and headings

- When a link or button opens a page or dialog, make the destination's title repeat the words of the link ("Billing history" opens "Billing history"), because people confirm they arrived where they meant to go. Check: compare each link text with the `h1` or dialog title it leads to.
- One `h1` per page and no skipped heading levels. Check: list the headings in order and read the outline.
- When writing an entry page headline or tagline, say what the product is and what the person can do in plain words, because a vague claim leaves the first question unanswered. Check: read the headline alone and name the product category.
- When setting the document title, make it unique and put the specific part first ("Billing - Account settings - Product"), because tabs and history cut the end. Check: open three pages and read the tab titles.
- When a heading orients, avoid generic headings such as "Overview" or "Details" repeated on several pages, because identical headings leave people unsure which page they are on. Check: no two pages share the same `h1`.
- When a label or list item may be truncated or scanned, put the distinguishing word first ("Q3 report draft" over "Draft of the report for Q3"), because truncation and skimming both drop the end. Check: truncate the list in a narrow viewport and confirm items stay distinct.

## Buttons and links

- A button names its outcome as verb and object ("Save changes"), never "Submit", "OK" or "Yes". Check: grep the button strings for those three.
- Link text names its destination ("View billing history"), never "click here"; repeated links get item-specific text. Check: read the list of links out of context.
- A dismiss button says what dismissing does ("Keep editing", "Discard draft"), not "Cancel". Check: both buttons in every dialog make sense read alone.
- When an action affects several items, include the count ("Archive 12 messages"), because the count is the consequence. Check: bulk-action buttons interpolate the selection count.
- When offering a choice to decline, use neutral wording ("No thanks", "Not now") at the same visual weight as accepting, with no guilt phrasing, because guilt wording and a faint decline push people into choices they did not want. Check: compare the two buttons' size and color in a screenshot.

## Errors

- When writing an error, say what happened, why if it helps, and what to do now ("Card expired. Use a different card or update the expiry date."). Check: each error string contains an action the person can take.
- When an error could read as blame, state the problem instead of the person's fault ("That code has expired" instead of "You entered an invalid code"), because blame makes people defensive and does not explain the fix. Check: grep error strings for "you failed", "invalid input", "illegal".
- When the cause is technical, keep the plain message first and put codes or stack details in an expandable section, because a raw code shown first gives people nothing to act on. Check: no error string starts with a code or exception name.
- When an error involves the person's data, say what happened to it ("Your changes are saved on this device and will upload when you reconnect"), because the first worry after an error is lost work. Check: every save-related error mentions the data's state.

Starting points by situation (adapt the nouns to the product):

| Situation | Message pattern | Example |
|---|---|---|
| Wrong format | What is expected, with an example | "Enter a date like 14 March 2026." |
| Missing value | What is needed and why | "Add a delivery address so we can ship your order." |
| No permission | What is restricted and who can change it | "Only workspace owners can change billing. Ask an owner to give you access." |
| Network | What failed, what was kept, what to try | "Couldn't reach the server. Your text is kept. Try again." |
| Rate limited | When to retry | "Too many attempts. Try again in 30 seconds." |
| Not found | What is missing and a way on | "This project was moved or deleted. Go to all projects." |
| Server failure | Apology-free fact, retry, support route | "We couldn't save this. Try again, or contact support if it keeps happening." |

- When text must be read in a block, break it with short paragraphs, descriptive subheadings and lists for parallel items, and put the point first, because people scan before they read.

## Empty, loading and success text

- When a region is empty, write what will appear here and the next action ("Projects you create appear here. Create a project."), and for no-results states, suggest a fix ("No matches for 'invioce'. Check the spelling or clear filters."). Check: every empty branch in the code has a string with an action.
- When a count is zero, use words ("No unread messages") instead of a number in parentheses, because "(0)" reads as a broken counter. Check: grep templates for counts rendered without a zero branch, and the rendered output for `(0)`.
- When describing work in progress, name the work ("Saving draft", "Uploading 3 of 8 photos"), and for long waits add what is happening, an estimate if known, and a way to cancel, because a generic "Loading" says nothing about whether anything is moving. Keep loading lines specific to the product, because stock whimsical lines repeat across products and read as filler. Check: grep for bare "Loading" strings.
- When a status changes, pair the strings: "Saving" then "Saved", "Syncing" then "Synced 2 min ago", because a status that never resolves looks stuck. Check: every in-progress string has a matching done string.
- When reporting success, name the result ("3 files deleted", "Invite sent to ana@example.com"), and for partial success list both parts ("3 of 4 photos uploaded. 1 was larger than 20 MB."), because a generic "Done" does not confirm the right thing happened. Check: success strings interpolate the object or count.

## Toasts, summaries and announcements

- When writing a toast, use one short sentence that names the result and at most one action with a one-word verb ("Message archived. Undo"), because toasts disappear before long text can be read. Check: no toast wraps past two lines at the narrowest viewport.
- When a form has several errors, head the summary with the count ("2 fields need attention") and list each field's message as a link to that field, because the count tells people the size of the fix before they start. Check: each summary link moves focus to its field.
- When text goes into a live region, announce the result only ("Saved", "3 results"), keep it under one sentence, and avoid repeating the same announcement on every keystroke, because screen readers read every change aloud. Check: type in a filtered search with a screen reader on and count the announcements.

## Confirmations and disclosures

- When a confirmation is needed (the action cannot be undone or is costly), write the title as a direct question naming the action and object ("Delete the Q3 report?"), the body as the consequence and quantity ("This deletes 47 files for everyone in the workspace. It cannot be undone."), and the buttons as verbs ("Delete 47 files", "Keep files"), because many people read only the buttons. Check: no confirmation uses "OK" or "Are you sure?".
- When the highest stakes require typing the object's name, say exactly what to type ("Type acme-prod to confirm"), because people cannot guess the exact string. Check: the expected text is shown in the prompt.
- When an action has a consequence people would not expect, state it before the click, next to the control ("Changing your username breaks links to your old profile"), because a surprise after the click comes too late to act on. Check: the text is visible without hovering.
- When copy claims urgency or scarcity ("2 seats left", "Offer ends in 10 min"), show it only when the number is real and the countdown does not reset, because invented pressure is found out and costs trust in every other message. Check: reload the page and confirm the number and the timer hold.
- When a button commits to something, make it do exactly what its label says and nothing more (a "Download" button does not also subscribe). Check: trigger each button and compare the network requests with its label.
- When writing a decline, opt-out or cancel option, avoid double negatives and keep its position and visual weight equal to the accept option, because trick wording and misdirection are manipulation. Test: would you accept this being done to you. Check: read each opt-out string for a negative inside a negative.
- When writing money surfaces (invoice, receipt, failed payment, plan limit), state the amount, the date and the next step in plain words, warn before a limit or charge arrives, because surprise bills and silent lockouts lose trust.
- When showing price, fees, renewal terms, cancellation, opt-outs or data use, keep the full information at the size and contrast of body text and show the total before the final step, because de-emphasized or shortened terms hide material facts from the person paying. Check: computed size and contrast of those strings match body text, and the total price appears on the step before payment.

## Help and explanations

- When a permission or consent prompt gets its one sentence of explanation, name the benefit to the person ("Location lets us show stores near you."), because a request with no stated benefit gets denied. When to explain at all is covered in `references/states.md`.
- When cutting words, remove welcome lines, repeated headings, polite filler and instructions nobody needs; never cut legal, price or data-use information or an error explanation below what, why and what to do, because extra words slow scanning while missing terms mislead. Check: no string restates the heading directly above it.

## Tone

- When choosing tone, keep the product's voice constant and shift tone by moment: brief on success, calm and specific in errors, plain and serious for destructive actions, because a joke at the wrong moment reads as indifference. Check: read the error and destructive strings in a row and confirm none jokes.
- When writing sentences, keep one idea per sentence and prefer a period or a colon over a dash, because a dash joins two statements that scan and translate better apart. Skip exclamation marks in routine messages. Check: grep strings for the em dash character (U+2014), for `!`, and for sentences over about 20 words.

## Numbers, dates and units

- When writing a date people must read correctly, spell the month ("4 May 2026") or use the locale format, never an all-numeric form, because 04/05 means April or May depending on the region. For relative times ("3 h ago"), show the absolute time on hover and focus. Check: hover a relative timestamp.
- Counts use the i18n library's plural rules, never an appended "s". Check: grep for `+ 's'` and `count === 1 ?` in string code.

## Translation-safe strings

- When a color, icon or gesture carries meaning (red for danger, a thumbs-up, a check mark), do not rely on it alone across markets, and keep text out of images, because meanings and reading direction vary by culture and baked-in text cannot be translated. Check: list meaning-bearing symbols and confirm a word accompanies each.
- When a sentence contains values, keep the whole sentence as one string with named placeholders ("{count} files moved to {folder}"), because concatenated fragments cannot be reordered by translators. Check: grep for string concatenation around translated fragments.
- When a word is ambiguous ("Order" as a noun or a verb), leave translators a context note. Check: every ambiguous key has a context note.
- When fitting text into the layout, expect expansion (German and Finnish around 30 to 40% longer than English, French and Spanish around 20%) and contraction in Chinese and Japanese, and never size a button to its English text, because text sized to English clips in longer languages. Check: render with pseudo-localized strings 30% longer and look for clipping.
- When the page has a language, set `lang` on the root and on any passage in another language, because screen readers and hyphenation depend on it. Check: read the `lang` attribute in the DOM.

## Done when

- Every new string uses the project's existing noun and casing for its concept.
- Every dismiss button says what dismissing does, and bulk actions name their count.
- Every error states what happened and what to do now, and keeps technical detail secondary.
- Every empty state names what goes there and offers one action.
- Every confirmation names the object, the consequence and a verb on each button.
- Dates people must read are unambiguous, plurals use the i18n library's plural rules, and every sentence with values is one string.
- A pseudo-localized render at 30% longer shows no clipped text.
