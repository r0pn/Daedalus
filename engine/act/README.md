# Act lab: the maze acting against you, and live ball size

Steps 6 and 7 of the engine's build order (doc "Game code structure"), built as a page over the shared engine. Nothing in
core/, rules/, view/ or levels/ is changed; the hooks this needs are listed at the end.

```
acts.js      the act slot (rules): tell (knock) -> act -> way out, the level field `acts`
size.js      live ball size (rules): the radius changes smoothly in play; weight, pull and the picture follow
step.js      steps a run with its acts (until rules/run.js calls the act slot itself)
check.js     format check for `acts`
boards.js    seven test boards, one verb each, plus one with everything
actView.js   the picture: dowel plugs, gates in slots, tokens, the knock's jolt
eye.js       the low camera behind a tiny ball
stage.js     LAB COPY of view/stage.js with st.frame(up, eye) (hook 1 below); merge back and delete when accepted
fixed.js     ?fixed: zone acts fire at fixed times instead (fixed vs reactive, by hand)
prove.mjs    fairness: node act/prove.mjs  (aware / racing / naive bot per board)
acts.test.mjs  checks, run by act/build.sh before every build
page.js/.html  the page: bash act/build.sh -> dist/act-MMDD-HHMM.html
```

Rules the act slot keeps (designers' list, Dec 27): one knock from under the board 0.7 s before anything moves; an act
never lands on the ball or where it will be in the next 0.15 s; a board ships only if a bot driving every act's worst
case finishes from five starts. Fast players can beat an act by being past it before the knock runs out.

Page: ?board=N, ?level=N (built-in boards, size chips only), ?bot, ?naive, ?fixed, ?stay, ?manual, ?auto.

## Hooks asked of the engine owner (Dec 28)
1. view/stage.js: st.frame(up, eye) with eye = { k, pos, look, fov }: blend the window camera to the low camera behind
   a tiny ball. Done in the lab copy act/stage.js (diff against view/stage.js = the patch); sky behind the tiny view.
2. levels/check.js: accept `acts` and call act/check.js.
3. rules/run.js: call the act slot each tick (`if (run.acts) run.acts.step(STEP)`, lean added to the tilt), so step.js goes.
4. core/ball.js or rules/run.js: rolling resistance and the rest limit scale with the pull (ball.r / 5.6) like gravity
   already does. Today a 1.1 mm ball stops under about 1.7 degrees of tilt (act-tiny is not gated for this reason).
