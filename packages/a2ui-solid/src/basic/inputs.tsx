/*
 * Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Modified for a2ui-solid.
 */

import {createSignal, For, Show} from 'solid-js';
import {defineBasicView, hasValue, stringProp, textOf, ValidationErrors} from './basic-view';
import {
  CHECK_BOX_STYLES,
  CHOICE_PICKER_STYLES,
  DATE_TIME_INPUT_STYLES,
  SLIDER_STYLES,
  TEXT_FIELD_STYLES,
} from './styles';

type Setter<T> = ((value: T) => void) | undefined;

/** Calls the prop's `set<Prop>` setter, if the prop is bound to the data model. */
function set<T>(props: Record<string, unknown>, key: string, value: T): void {
  (props[key] as Setter<T>)?.(value);
}

export const TextField = defineBasicView('TextField', TEXT_FIELD_STYLES, 'box', view => {
  const {props} = view;
  const inputId = `${view.domId}-input`;
  const type = () =>
    props['variant'] === 'number'
      ? 'number'
      : props['variant'] === 'obscured'
        ? 'password'
        : 'text';
  const common = () => ({
    'id': inputId,
    'class': view.invalid() ? 'a2ui-textfield a2ui-invalid' : 'a2ui-textfield',
    // `placeholder` is new in v1.0.
    'placeholder': stringProp(props['placeholder']) || undefined,
    'aria-label': view.label(),
    'aria-description': view.description(),
    'aria-invalid': view.invalid() ? ('true' as const) : undefined,
    'aria-describedby': view.errorId(),
  });
  const value = () => textOf(props['value']);
  const onInput = (event: InputEvent & {currentTarget: HTMLInputElement | HTMLTextAreaElement}) =>
    set(props, 'setValue', event.currentTarget.value);

  return (
    <>
      <Show when={props['label']}>
        <label for={inputId}>{String(props['label'])}</label>
      </Show>
      <Show
        when={props['variant'] === 'longText'}
        fallback={<input {...common()} type={type()} value={value()} onInput={onInput} />}
      >
        <textarea {...common()} value={value()} onInput={onInput} />
      </Show>
      <ValidationErrors view={view} />
    </>
  );
});

export const CheckBox = defineBasicView('CheckBox', CHECK_BOX_STYLES, 'box', view => {
  const {props} = view;
  return (
    <div class="a2ui-checkbox-container">
      <label class={view.invalid() ? 'a2ui-checkbox a2ui-invalid' : 'a2ui-checkbox'}>
        <input
          type="checkbox"
          class={view.invalid() ? 'a2ui-invalid' : undefined}
          checked={props['value'] === true}
          aria-label={view.label()}
          aria-description={view.description()}
          aria-invalid={view.invalid() ? 'true' : undefined}
          aria-describedby={view.errorId()}
          onChange={event => set(props, 'setValue', event.currentTarget.checked)}
        />
        <span class="a2ui-check-box-text">{stringProp(props['label']) ?? ''}</span>
      </label>
      <ValidationErrors view={view} />
    </div>
  );
});

interface ChoiceOption {
  readonly label: unknown;
  readonly value: string;
}

export const ChoicePicker = defineBasicView('ChoicePicker', CHOICE_PICKER_STYLES, 'box', view => {
  const {props, node} = view;
  const [filter, setFilter] = createSignal('');
  const selected = (): readonly string[] => {
    const value = props['value'];
    return Array.isArray(value) ? (value as string[]) : typeof value === 'string' ? [value] : [];
  };
  const multiple = () => props['variant'] === 'multipleSelection';
  const chips = () => props['displayStyle'] === 'chips';
  const toggle = (value: string) => {
    const current = selected();
    if (!multiple()) set(props, 'setValue', [value]);
    else if (current.includes(value)) {
      set(
        props,
        'setValue',
        current.filter(item => item !== value),
      );
    } else set(props, 'setValue', [...current, value]);
  };
  const options = (): readonly ChoiceOption[] => {
    const all = Array.isArray(props['options']) ? (props['options'] as ChoiceOption[]) : [];
    const query = filter().toLowerCase();
    return props['filterable'] && query
      ? all.filter(option => String(option.label).toLowerCase().includes(query))
      : all;
  };
  // Radio group names are document-scoped while component ids are only
  // surface-scoped, so the name qualifies the component id with the surface id
  // and the data path (which tells template instances apart).
  const surfaceId = node.context?.dataContext.surface?.id ?? 'default';
  const groupName = `a2ui-choice-${surfaceId}-${node.componentId}-${node.dataPath.replace(/[^a-zA-Z0-9-]/g, '_')}`;
  const labelId = `${view.domId}-label`;
  const hasLabel = () => hasValue(props['label']);

  return (
    <>
      <Show when={hasLabel()}>
        <label id={labelId}>{String(props['label'])}</label>
      </Show>
      <Show when={props['filterable']}>
        <input
          type="text"
          class="a2ui-filter-input"
          placeholder="Filter options..."
          aria-label="Filter options"
          value={filter()}
          onInput={event => setFilter(event.currentTarget.value)}
        />
      </Show>
      <div
        role={!chips() && !multiple() ? 'radiogroup' : 'group'}
        aria-label={view.label()}
        aria-labelledby={view.label() === undefined && hasLabel() ? labelId : undefined}
        aria-description={view.description()}
        aria-invalid={view.invalid() ? 'true' : undefined}
        aria-describedby={view.errorId()}
        class={`a2ui-choice-picker ${chips() ? 'a2ui-chips-group' : 'a2ui-options-group'}`}
      >
        <For each={options()} keyed={option => option.value}>
          {option => (
            <Show
              when={chips()}
              fallback={
                <label class="a2ui-option-label">
                  <input
                    type={multiple() ? 'checkbox' : 'radio'}
                    name={multiple() ? undefined : groupName}
                    value={option().value}
                    checked={selected().includes(option().value)}
                    onChange={() => toggle(option().value)}
                    class="a2ui-option-input"
                  />
                  <span class="a2ui-option-text">{String(option().label)}</span>
                </label>
              }
            >
              <button
                type="button"
                class={
                  selected().includes(option().value) ? 'a2ui-chip a2ui-chip-selected' : 'a2ui-chip'
                }
                aria-pressed={selected().includes(option().value) ? 'true' : 'false'}
                onClick={() => toggle(option().value)}
              >
                {String(option().label)}
              </button>
            </Show>
          )}
        </For>
      </div>
      <ValidationErrors view={view} />
    </>
  );
});

export const Slider = defineBasicView('Slider', SLIDER_STYLES, 'box', view => {
  const {props} = view;
  const inputId = `${view.domId}-input`;
  const min = () => (typeof props['min'] === 'number' ? props['min'] : 0);
  const max = () => (typeof props['max'] === 'number' ? props['max'] : 100);
  // `steps` is new in v1.0.
  const step = () => {
    const steps = props['steps'];
    return typeof steps === 'number' && steps > 0 && max() > min()
      ? (max() - min()) / steps
      : undefined;
  };
  const value = () => props['value'];

  return (
    <div class="a2ui-slider-container">
      <div class="a2ui-slider-header">
        <Show when={hasValue(props['label'])} fallback={<span class="a2ui-slider-label" />}>
          <label class="a2ui-slider-label" for={inputId}>
            {String(props['label'])}
          </label>
        </Show>
        <span class="a2ui-slider-value">{value() == null ? '' : String(value())}</span>
      </div>
      <input
        id={inputId}
        type="range"
        min={min()}
        max={max()}
        step={step()}
        aria-label={view.label()}
        aria-description={view.description()}
        aria-invalid={view.invalid() ? 'true' : undefined}
        aria-describedby={view.errorId()}
        value={value() == null ? '0' : String(value()) || '0'}
        onInput={event => set(props, 'setValue', Number(event.currentTarget.value))}
        class="a2ui-slider"
      />
      <ValidationErrors view={view} />
    </div>
  );
});

/** Today as YYYY-MM-DD in the user's time zone. */
function localIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Turns an ISO or partial date or time into what a date or time input
 * accepts: no time zone, no seconds. The time zone is dropped, not applied.
 */
function normalizeDateTime(value: string, type: 'date' | 'time'): string {
  if (!value) return '';
  if (value.includes('T')) {
    const [date, time] = value.split('T');
    return type === 'date' ? (date?.substring(0, 10) ?? '') : (time?.substring(0, 5) ?? '');
  }
  if (type === 'date') return value.includes('-') ? value.substring(0, 10) : '';
  return value.includes(':') ? value.substring(0, 5) : '';
}

function stringOf(value: unknown): string {
  return typeof value === 'string' ? value : value ? String(value as number) : '';
}

export const DateTimeInput = defineBasicView(
  'DateTimeInput',
  DATE_TIME_INPUT_STYLES,
  'box',
  view => {
    const {props} = view;
    const enableTime = () => props['enableTime'] === true;
    const enableDate = () =>
      typeof props['enableDate'] === 'boolean' ? props['enableDate'] : !enableTime();
    const raw = () => stringOf(props['value']);
    const combined = () => enableDate() && enableTime();
    const labelId = `${view.domId}-label`;
    const dateId = `${view.domId}-date`;
    const timeId = `${view.domId}-time`;
    const hasLabel = () => hasValue(props['label']);
    const labelledBy = () =>
      combined() && view.label() === undefined && hasLabel() ? labelId : undefined;

    const onDate = (date: string) => {
      if (!enableTime()) return set(props, 'setValue', date);
      const value = raw();
      const time = value.includes('T')
        ? value.split('T')[1]
        : value.includes(':')
          ? value
          : '00:00:00';
      set(props, 'setValue', `${date}T${time}`);
    };
    const onTime = (time: string) => {
      if (!enableDate()) return set(props, 'setValue', time);
      const value = raw();
      const date = value.includes('T')
        ? value.split('T')[0]
        : value.includes('-')
          ? value
          : localIsoDate();
      set(props, 'setValue', `${date}T${time}:00`);
    };
    const inputProps = () => ({
      'aria-label': view.label(),
      'aria-description': !combined() ? view.description() : undefined,
      'aria-invalid': view.invalid() ? ('true' as const) : undefined,
      'aria-describedby': view.errorId(),
      'class': 'a2ui-date-time-input',
    });

    return (
      <div class="a2ui-date-time-container">
        <Show when={hasLabel()}>
          <label id={labelId} class="a2ui-date-time-label" for={enableDate() ? dateId : timeId}>
            {String(props['label'])}
          </label>
        </Show>
        <div
          class="a2ui-date-time-inputs"
          role={combined() ? 'group' : undefined}
          aria-label={combined() ? view.label() : undefined}
          aria-labelledby={labelledBy()}
          aria-description={combined() ? view.description() : undefined}
        >
          <Show when={enableDate()}>
            <input
              {...inputProps()}
              id={dateId}
              type="date"
              min={normalizeDateTime(stringOf(props['min']), 'date') || undefined}
              max={normalizeDateTime(stringOf(props['max']), 'date') || undefined}
              value={normalizeDateTime(raw(), 'date')}
              onChange={event => onDate(event.currentTarget.value)}
            />
          </Show>
          <Show when={enableTime()}>
            <input
              {...inputProps()}
              id={timeId}
              type="time"
              aria-labelledby={labelledBy()}
              min={normalizeDateTime(stringOf(props['min']), 'time') || undefined}
              max={normalizeDateTime(stringOf(props['max']), 'time') || undefined}
              value={normalizeDateTime(raw(), 'time')}
              onChange={event => onTime(event.currentTarget.value)}
            />
          </Show>
        </div>
        <ValidationErrors view={view} />
      </div>
    );
  },
);
