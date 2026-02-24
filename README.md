<<<<<<< HEAD
# chord
코드연습이나하자
=======
# Piano Chord / Progression Trainer (React)

Phase 5 implementation (v2):
- React + TypeScript + Vite
- Large center chord display
- Random chord / progression modes
- Key pool (all or selected), scale type, interval, display mode, harmony complexity
- Progression presets + custom Roman input (`-` separator)
- Progression mode option: show progression names instead of chord names in main display
- Chord symbol notation options: `maj7` / `M7` / jazz (`-7`, `△7`, `ø7`, `°`)
- Audio ON/OFF, 3-2-1 count-in
- Scoring mode toggle (show/hide success/fail + stats panel)
- Keyboard/voicing view toggle (Canvas piano)
- Score view toggle (VexFlow Grand Staff with key signature)
- Triad voicing fixed: LH root + RH `1-3-5`
- Progression-mode RH inversion toggle with DP voice-leading (alpha=0.3)
- 7th RH voicing mode: `7-3-5`(default) / `3-5-7`
- Drift-corrected scheduling for chord stepping
- Self-report buttons: success / fail
- Stats: overall, by key, by progression, recent 20
- Spaced repetition weighted sampling (fail-up, success-decay)
- Start/Stop transport + keyboard shortcuts
- Module split: `SettingsPanel`, `ChordDisplay`, `ProgressionStrip`, `PracticeEngine`

## Run

1. Install dependencies

```bash
npm install
```

2. Start dev server

```bash
npm run dev
```

3. Build

```bash
npm run build
```

## GitHub Pages Deploy

이 프로젝트는 `build` 시 Vite `base`를 `./`로 사용하도록 설정되어,
`https://<user>.github.io/<repo>/` 같은 레포 하위 경로에서도 정적 파일 경로가 깨지지 않습니다.

1. 이 저장소를 GitHub에 push
2. GitHub 저장소 설정에서 `Settings > Pages`로 이동
3. `Source`를 `GitHub Actions`로 선택
4. `main`(또는 `master`) 브랜치에 push하면 `.github/workflows/deploy-pages.yml`이 자동 배포

### Fallback: Branch (`main/docs`) 배포

Actions 설정이 꼬였을 때는 아래 방식이 가장 단순합니다.

1. 정적 파일 생성

```bash
npm run build:pages
```

2. `docs/`를 커밋/푸시
3. GitHub `Settings > Pages`에서:
   - `Source`: `Deploy from a branch`
   - `Branch`: `main`
   - `Folder`: `/docs`

## Keyboard shortcuts

- `Space`: Start / Stop
- `ArrowRight`: Next
- `ArrowUp`: Interval +0.5s
- `ArrowDown`: Interval -0.5s

## Project structure

- `src/engine/PracticeEngine.ts`: state, round generation, timer loop, control actions
- `src/components/SettingsPanel.tsx`: settings and controls UI
- `src/components/ChordDisplay.tsx`: large current chord display
- `src/components/ProgressionStrip.tsx`: show-all progression with current-step highlight
- `src/lib/musicTheory.ts`: Roman parser, diatonic/secondary dominant chord builder
- `src/lib/voicing.ts`: LH/RH voicing builder + progression DP optimizer
- `src/constants/music.ts`: key definitions, preset progressions, defaults
- `src/engine/AudioManager.ts`: smplr load attempt + fallback synth/click engine
- `src/components/KeyboardCanvas.tsx`: 2-octave keyboard canvas renderer
- `src/components/ScoreView.tsx`: phase-5 score renderer (VexFlow grand staff + key signature)
- `src/App.tsx`: phase-5 composition, transport, and rendering

## Note

- The app attempts to load `smplr` (`SplendidGrandPiano`) at runtime.
- If `smplr` is unavailable in the current environment, it falls back to a built-in WebAudio synth so audio features still work.
>>>>>>> 95bafaa (Initial commit: chord trainer + github pages)
