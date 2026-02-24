import { useEffect, useMemo, useState } from 'react';
import {
  MAJOR_KEYS,
  MAX_INTERVAL,
  MINOR_KEYS,
  MIN_INTERVAL,
  PROGRESSION_PRESETS,
} from '../constants/music';
import { PracticeSettings } from '../types';

interface SettingsPanelProps {
  settings: PracticeSettings;
  activeKeyCount: number;
  onPatchSettings: (patch: Partial<PracticeSettings>) => void;
  onToggleKey: (keyId: string) => void;
}

const INTERVAL_PRESETS = Array.from({ length: 20 }, (_, index) => Number((0.5 + index * 0.5).toFixed(1)));

type IntervalInputMode = 'preset' | 'custom';

function clampInputInterval(value: number): number {
  if (Number.isNaN(value)) {
    return MIN_INTERVAL;
  }

  return Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, value));
}

function shouldShowMajor(scaleType: PracticeSettings['scaleType']): boolean {
  return scaleType === 'major' || scaleType === 'both';
}

function shouldShowMinor(scaleType: PracticeSettings['scaleType']): boolean {
  return scaleType === 'minor' || scaleType === 'both';
}

function isPresetInterval(value: number): boolean {
  return INTERVAL_PRESETS.includes(Number(value.toFixed(1)));
}

export default function SettingsPanel({
  settings,
  activeKeyCount,
  onPatchSettings,
  onToggleKey,
}: SettingsPanelProps) {
  const [intervalInputMode, setIntervalInputMode] = useState<IntervalInputMode>(() =>
    isPresetInterval(settings.intervalSec) ? 'preset' : 'custom',
  );
  const [customIntervalText, setCustomIntervalText] = useState(settings.intervalSec.toString());

  const intervalSelectValue = useMemo(() => {
    if (intervalInputMode === 'custom') {
      return 'custom';
    }

    const normalized = Number(settings.intervalSec.toFixed(1));
    return isPresetInterval(normalized) ? normalized.toString() : 'custom';
  }, [intervalInputMode, settings.intervalSec]);

  useEffect(() => {
    if (intervalInputMode === 'custom') {
      setCustomIntervalText(settings.intervalSec.toString());
      return;
    }

    if (!isPresetInterval(settings.intervalSec)) {
      setIntervalInputMode('custom');
      setCustomIntervalText(settings.intervalSec.toString());
    }
  }, [intervalInputMode, settings.intervalSec]);

  const commitCustomInterval = () => {
    const normalized = customIntervalText.replace(',', '.').trim();
    if (!normalized) {
      setCustomIntervalText(settings.intervalSec.toString());
      return;
    }

    const parsed = Number(normalized);
    if (Number.isNaN(parsed)) {
      setCustomIntervalText(settings.intervalSec.toString());
      return;
    }

    const clamped = clampInputInterval(parsed);
    onPatchSettings({ intervalSec: clamped });
    setCustomIntervalText(clamped.toString());
  };

  return (
    <aside className="settings-panel">
      <section className="settings-section">
        <h3>출제 방식</h3>

        <div className="setting-row">
          <span className="setting-label">모드</span>
          <div className="inline-options">
            <label>
              <input
                type="radio"
                name="mode"
                checked={settings.mode === 'random'}
                onChange={() => onPatchSettings({ mode: 'random' })}
              />
              랜덤 코드
            </label>
            <label>
              <input
                type="radio"
                name="mode"
                checked={settings.mode === 'progression'}
                onChange={() => onPatchSettings({ mode: 'progression', displayMode: 'show-all' })}
              />
              진행
            </label>
          </div>
        </div>

        <div className="setting-row">
          <span className="setting-label">코드 종류</span>
          <div className="inline-options">
            <label>
              <input
                type="radio"
                name="complexity"
                checked={settings.complexity === 'triad'}
                onChange={() => onPatchSettings({ complexity: 'triad' })}
              />
              트라이어드
            </label>
            <label>
              <input
                type="radio"
                name="complexity"
                checked={settings.complexity === 'seventh'}
                onChange={() => onPatchSettings({ complexity: 'seventh' })}
              />
              7화음
            </label>
            <label>
              <input
                type="radio"
                name="complexity"
                checked={settings.complexity === 'both'}
                onChange={() => onPatchSettings({ complexity: 'both' })}
              />
              트라이어드 + 7화음
            </label>
          </div>
        </div>

        {settings.mode === 'progression' && (
          <div className="setting-row">
            <span className="setting-label">중앙 표시</span>
            <div className="inline-options">
              <label>
                <input
                  type="checkbox"
                  checked={settings.showProgressionNameInMainDisplay}
                  onChange={(event) =>
                    onPatchSettings({ showProgressionNameInMainDisplay: event.target.checked })
                  }
                />
                코드이름 대신 진행이름 보기
              </label>
            </div>
          </div>
        )}

        {settings.complexity !== 'triad' && (
          <div className="setting-row">
            <span className="setting-label">7화음 RH 보이싱</span>
            <div className="inline-options">
              <label>
                <input
                  type="radio"
                  name="seventhRhVoicingMode"
                  checked={settings.seventhRhVoicingMode === '735'}
                  onChange={() => onPatchSettings({ seventhRhVoicingMode: '735' })}
                />
                7-3-5 (기본)
              </label>
              <label>
                <input
                  type="radio"
                  name="seventhRhVoicingMode"
                  checked={settings.seventhRhVoicingMode === '357'}
                  onChange={() => onPatchSettings({ seventhRhVoicingMode: '357' })}
                />
                3-5-7
              </label>
            </div>
          </div>
        )}

        {settings.mode === 'progression' && (
          <div className="setting-row">
            <span className="setting-label">RH 전위 허용</span>
            <div className="inline-options">
              <label>
                <input
                  type="checkbox"
                  checked={settings.allowRhInversion}
                  onChange={(event) => onPatchSettings({ allowRhInversion: event.target.checked })}
                />
                최소 이동 + LH 근처
              </label>
            </div>
          </div>
        )}
      </section>

      <section className="settings-section">
        <h3>출제 조건</h3>

        <div className="setting-row">
          <span className="setting-label">키 풀</span>
          <div className="inline-options">
            <label>
              <input
                type="radio"
                name="keyPoolMode"
                checked={settings.keySelectionMode === 'all'}
                onChange={() => onPatchSettings({ keySelectionMode: 'all' })}
              />
              전체 12키
            </label>
            <label>
              <input
                type="radio"
                name="keyPoolMode"
                checked={settings.keySelectionMode === 'subset'}
                onChange={() => onPatchSettings({ keySelectionMode: 'subset' })}
              />
              일부 선택
            </label>
          </div>
          <p className="setting-help">현재 풀: {activeKeyCount}개 키</p>
        </div>

        {settings.keySelectionMode === 'subset' && (
          <div className="key-grid-wrap">
            {shouldShowMajor(settings.scaleType) && (
              <div>
                <h4>메이저</h4>
                <div className="key-grid">
                  {MAJOR_KEYS.map((key) => (
                    <label key={key.id}>
                      <input
                        type="checkbox"
                        checked={settings.selectedKeyIds.includes(key.id)}
                        onChange={() => onToggleKey(key.id)}
                      />
                      {key.label}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {shouldShowMinor(settings.scaleType) && (
              <div>
                <h4>마이너</h4>
                <div className="key-grid">
                  {MINOR_KEYS.map((key) => (
                    <label key={key.id}>
                      <input
                        type="checkbox"
                        checked={settings.selectedKeyIds.includes(key.id)}
                        onChange={() => onToggleKey(key.id)}
                      />
                      {key.label}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="setting-row">
          <span className="setting-label">스케일 타입</span>
          <div className="inline-options">
            <label>
              <input
                type="radio"
                name="scaleType"
                checked={settings.scaleType === 'major'}
                onChange={() => onPatchSettings({ scaleType: 'major' })}
              />
              메이저만
            </label>
            <label>
              <input
                type="radio"
                name="scaleType"
                checked={settings.scaleType === 'minor'}
                onChange={() => onPatchSettings({ scaleType: 'minor' })}
              />
              마이너만
            </label>
            <label>
              <input
                type="radio"
                name="scaleType"
                checked={settings.scaleType === 'both'}
                onChange={() => onPatchSettings({ scaleType: 'both' })}
              />
              메이저+마이너
            </label>
          </div>
        </div>

        <div className="setting-row">
          <label className="setting-label" htmlFor="interval-select">
            인터벌(초)
          </label>
          <select
            id="interval-select"
            value={intervalSelectValue}
            onChange={(event) => {
              const value = event.target.value;

              if (value === 'custom') {
                setIntervalInputMode('custom');
                setCustomIntervalText(settings.intervalSec.toString());
                return;
              }

              setIntervalInputMode('preset');
              onPatchSettings({ intervalSec: clampInputInterval(Number(value)) });
            }}
          >
            {INTERVAL_PRESETS.map((preset) => (
              <option key={preset} value={preset.toString()}>
                {preset}초
              </option>
            ))}
            <option value="custom">직접 입력</option>
          </select>

          {intervalInputMode === 'custom' && (
            <input
              type="text"
              inputMode="decimal"
              value={customIntervalText}
              placeholder="0.5 ~ 10"
              onChange={(event) => setCustomIntervalText(event.target.value)}
              onBlur={commitCustomInterval}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  commitCustomInterval();
                }
              }}
            />
          )}
        </div>
      </section>

      <section className="settings-section">
        <h3>표기</h3>

        <div className="setting-row">
          <span className="setting-label">코드 표기법</span>
          <div className="inline-options">
            <label>
              <input
                type="radio"
                name="chordSymbolStyle"
                checked={settings.chordSymbolStyle === 'maj7'}
                onChange={() => onPatchSettings({ chordSymbolStyle: 'maj7' })}
              />
              maj7 표기 (Cmaj7)
            </label>
            <label>
              <input
                type="radio"
                name="chordSymbolStyle"
                checked={settings.chordSymbolStyle === 'M7'}
                onChange={() => onPatchSettings({ chordSymbolStyle: 'M7' })}
              />
              M7 표기 (CM7)
            </label>
            <label>
              <input
                type="radio"
                name="chordSymbolStyle"
                checked={settings.chordSymbolStyle === 'triangle7'}
                onChange={() => onPatchSettings({ chordSymbolStyle: 'triangle7' })}
              />
              재즈 표기 (C-7, C△7, Cø7)
            </label>
          </div>
        </div>

        <div className="setting-row">
          <span className="setting-label">추가 정보 표시</span>
          <div className="inline-options">
            <label>
              <input
                type="checkbox"
                checked={settings.showKeyLabel}
                onChange={(event) => onPatchSettings({ showKeyLabel: event.target.checked })}
              />
              키 표시
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.showChordTones}
                onChange={(event) => onPatchSettings({ showChordTones: event.target.checked })}
              />
              구성음 보여주기
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.showKeyboardVoicing}
                onChange={(event) => onPatchSettings({ showKeyboardVoicing: event.target.checked })}
              />
              건반 보기
            </label>
            {settings.showKeyboardVoicing && (
              <label>
                <input
                  type="checkbox"
                  checked={settings.showKeyboardNoteLabels}
                  onChange={(event) => onPatchSettings({ showKeyboardNoteLabels: event.target.checked })}
                />
                건반 위에 계이름 표기하기
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={settings.showScore}
                onChange={(event) => onPatchSettings({ showScore: event.target.checked })}
              />
              악보 보기
            </label>
          </div>
        </div>

        <div className="setting-row">
          <span className="setting-label">채점 모드</span>
          <div className="inline-options">
            <label>
              <input
                type="checkbox"
                checked={settings.scoringEnabled}
                onChange={(event) => onPatchSettings({ scoringEnabled: event.target.checked })}
              />
              성공/실패 및 통계 표시
            </label>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h3>오디오</h3>

        <div className="setting-row">
          <span className="setting-label">피아노 재생</span>
          <div className="inline-options">
            <label>
              <input
                type="checkbox"
                checked={settings.audioEnabled}
                onChange={(event) => onPatchSettings({ audioEnabled: event.target.checked })}
              />
              오디오 ON
            </label>
          </div>
        </div>

        <div className="setting-row">
          <span className="setting-label">카운트인</span>
          <div className="inline-options">
            <label>
              <input
                type="checkbox"
                checked={settings.countInEnabled}
                onChange={(event) => onPatchSettings({ countInEnabled: event.target.checked })}
              />
              3-2-1 후 시작
            </label>
          </div>
        </div>
      </section>

      {settings.mode === 'progression' && (
        <section className="settings-section">
          <h3>진행</h3>
          <div className="setting-row">
            <label className="setting-label" htmlFor="preset-select">
              프리셋
            </label>
            <select
              id="preset-select"
              value={settings.progressionPresetId}
              onChange={(event) => onPatchSettings({ progressionPresetId: event.target.value })}
            >
              {PROGRESSION_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="setting-row">
            <label className="setting-label" htmlFor="custom-progression-input">
              커스텀 진행 (- 구분)
            </label>
            <input
              id="custom-progression-input"
              type="text"
              placeholder="ii-V-I 또는 2-5-1"
              value={settings.customProgression}
              onChange={(event) => onPatchSettings({ customProgression: event.target.value })}
            />
            <p className="setting-help">로마숫자, 숫자(1~7), V/V 형태를 모두 지원합니다.</p>
          </div>
        </section>
      )}
    </aside>
  );
}
