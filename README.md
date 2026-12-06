# Lecturette Coach

A private, offline practice app for the AFSB/SSB **Lecturette**. You get a random topic, prepare, speak, and receive a scored report.

## Start it
Double-click **`Start Coach.bat`**. It starts Ollama and opens the app in your browser at http://127.0.0.1:8765.
Keep the black window open while you practise. Use Chrome or Edge and allow the microphone.

## What it scores (out of 10 each, overall out of 100)
**Delivery, measured from your voice**
- Pace: words per minute (ideal 130–160)
- Pauses: well-placed pauses vs mid-sentence hesitations and long blanks
- Fluency: filler words (um, uh, basically, you know…) and repeated words
- Voice modulation: how much your pitch rises and falls (flat = monotone)
- Energy: loudness variation, and whether your voice fades by the end
- Time management: how much of the allotted time you used, and how quickly you started

**Content, judged by the local AI coach**
- Structure, Clarity of thought, Conciseness, Grammar, Vocabulary & wording, Facts & examples, Group influence
- Confidence: the AI's judgement blended with your fillers, pauses, energy and hedging words ("I think", "maybe")

You also get: the 3 most important fixes, strengths, your transcript with fillers and pauses marked, grammar corrections,
stronger word choices, facts you could have used, an ideal outline, and a strong opening and closing line.

## Modes
- **Lecturette:** one topic, 2 min preparation (30 s to 3 min) and 3 min speech (2 to 4 min)
- **Rapid fire:** several short topics back to back (for example, 5 × 1 min)

## Topics
About 425 topics in 10 categories. 181 of them are marked **★ Most asked in SSB**. They were collected in Dec 2026 from
18 SSB preparation sources (SSBCrack, DefenceGuru, Military Choice, Defence Direct Education and others). The full list
and source URLs are in `app/ssb_topics.json`. In "Most asked" mode, topics listed by more independent sources come up more often.

## Report
A progress bar with time remaining while your speech is analysed, an overall score compared with your average, a bar for
each of the 14 skills against your average, a second-by-second timeline (pace, pitch variation, loudness, fillers and
pauses: hover to see what you said, click to play), pace, pause and filler charts, and a transcript you can click to play.

## Progress page
Score trend, what changed (your first sessions vs your latest), focus areas with drills, a trend for every skill,
a skill map (sessions × skills), a mistake tracker (fillers, pace, hedging, recurring grammar errors, overused words,
repeated advice), scores by topic category, and an on-demand **AI progress review**.

The light/dark switch is the button at the top right.

## Ranks, XP and badges
Every finished speech earns XP: your overall score, plus 20 if time management is 9 or more, plus 15 if you use fewer
than 2 fillers per minute. A rapid-fire round earns half. XP promotes you through Air Force ranks, from Cadet
(0 XP) up to Air Chief Marshal (15,000 XP). The insignia is a generic design, not an official emblem.
There are 12 achievement badges on the Achievements tab. Confetti marks a personal best, a promotion or a new badge.

While speaking, the coach shows a live voice waveform and a structure guide: opening, three points, then the
conclusion. It also tells you to "speak up" if your voice stays quiet, or to keep going after a long silence.

## Daily goal and calendar
The home page shows a daily speaking goal (3, 6, 9 or 15 minutes; change it in the goal card). A speech counts
towards the goal once its report is ready. The practice calendar below colours each day by how much you spoke,
and a star marks the days you reached your goal. Click a day to see that day's speeches.

## Learn tab
- **Topic Library:** all 426 topics, with search, category and "Not done / Done / Most asked" filters. Each topic
  shows your best score, and you can practise it directly or open its fact card.
- **Fact Cards:** the local AI writes a revision card for any topic in about 2 minutes. Each card has an
  overview, key points, facts and examples, positives, challenges, a way forward, power words, and opening and closing lines.
  If a card exists for your topic, a "Fact card" button appears during preparation. **Always verify the facts**:
  the small offline model sometimes gets names, dates and numbers wrong.
- **Warm-up Drills:** five 1–2 minute exercises:
  - Filler-free minute: counts every filler.
  - Power of the pause: measures each pause live.
  - Voice modulation: live pitch trace.
  - Voice projection: a loudness meter with a strong zone.
  - Tongue twisters: record yourself and play it back.
- **Vocabulary:** flashcards, a 10-question quiz and a word list. Words flagged in your own speeches come first,
  followed by 42 starter words for lecturettes.

## Re-attempt and compare
Every report has a **Re-attempt this topic** button. When you speak on a topic again, the new report shows a
side-by-side comparison with your previous attempt: overall score, all 14 skills, pace, fillers, words and pauses.

## Tips for accurate scores
- Use the same microphone and distance each time, so your energy and loudness scores are comparable across sessions.
- A quiet room helps speech recognition.
- Facts suggested by the small local AI can be wrong. Verify numbers before using them.

## Settings
Edit `app/config.py`:
- `WHISPER_MODEL`: `base.en` (faster) / `small.en` (default) / `medium.en` (most accurate, slower)
- `OLLAMA_MODEL`: any Ollama model you have pulled, such as `qwen3:4b-instruct` (default), or a larger one for better feedback

Your recordings and scores are stored only on this laptop in the `data/` folder.

## Share it with friends
Double-click **`Make Share Zip.bat`**. It creates `Lecturette Coach.zip` on your desktop. The zip contains only the
app, never your `data/` folder, so your recordings and records stay private. Send the zip in any way you like.
Your friends follow `HOW TO INSTALL.txt` inside it.

## Fresh setup on another computer
Double-click **`Install Lecturette Coach.bat`**. It installs Python 3.12 (for the current Windows user only),
the exact library versions in `requirements-lock.txt`, Ollama, the AI model and the speech model. It also adds a
desktop shortcut. You can run it again safely: finished steps are skipped.
