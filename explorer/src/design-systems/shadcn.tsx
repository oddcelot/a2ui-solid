import {createSignal, For, Show} from 'solid-js';
import {Button as KButton} from '@kobalte/core/button';
import {Checkbox} from '@kobalte/core/checkbox';
import {RadioGroup} from '@kobalte/core/radio-group';
import {Slider} from '@kobalte/core/slider';
import {Tabs} from '@kobalte/core/tabs';
import {TextField} from '@kobalte/core/text-field';
import {ToggleGroup} from '@kobalte/core/toggle-group';
import type {Catalog} from '@a2ui/web_core';
import {createNodeAction, type SolidCatalogComponent} from 'a2ui-solid';
import {choices, Errors, sliderRange, text, type Views, withViews} from './shared';
import './shadcn.css';

/*
 * The basic catalog drawn in the style of shadcn/ui: Kobalte's accessible
 * primitives (what shadcn-solid builds on) with shadcn's neutral look, in plain
 * CSS (shadcn.css). The components keep the basic catalog's names and schemas,
 * so the same A2UI renders either way; the ones not listed here (Card, Text,
 * Divider, Modal, ...) are the Solid basic components restyled by the CSS.
 */

const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const views: Views = {
  Button: view => {
    const action = createNodeAction(() => view.props.action);
    return (
      <KButton
        class="ds-button"
        data-variant={view.props.variant ?? 'default'}
        ref={view.accessibilityRef}
        disabled={view.props.isValid === false || action.running()}
        onClick={() => void action.run()}
      >
        {view.props.child ? view.buildChild(view.props.child) : null}
      </KButton>
    );
  },

  TextField: view => {
    const long = () => view.props.variant === 'longText';
    const type = () =>
      view.props.variant === 'number'
        ? 'number'
        : view.props.variant === 'obscured'
          ? 'password'
          : 'text';
    return (
      <TextField
        class="ds-field"
        value={text(view.props.value)}
        onChange={value => view.props.setValue?.(value)}
        validationState={view.props.isValid === false ? 'invalid' : 'valid'}
      >
        <Show when={view.props.label}>
          <TextField.Label class="ds-label">{text(view.props.label)}</TextField.Label>
        </Show>
        <Show
          when={long()}
          fallback={
            <TextField.Input
              class="ds-input"
              type={type()}
              placeholder={view.props.placeholder}
              ref={view.accessibilityRef}
            />
          }
        >
          <TextField.TextArea
            class="ds-input ds-textarea"
            placeholder={view.props.placeholder}
            ref={view.accessibilityRef}
          />
        </Show>
        <Errors view={view} class="ds-errors" />
      </TextField>
    );
  },

  CheckBox: view => (
    <div class="ds-stack">
      <Checkbox
        class="ds-checkbox"
        checked={view.props.value === true}
        onChange={checked => view.props.setValue?.(checked)}
        validationState={view.props.isValid === false ? 'invalid' : 'valid'}
      >
        <Checkbox.Input class="ds-checkbox__input" ref={view.accessibilityRef} />
        <Checkbox.Control class="ds-checkbox__control">
          <Checkbox.Indicator class="ds-checkbox__indicator">
            <Check />
          </Checkbox.Indicator>
        </Checkbox.Control>
        <Checkbox.Label class="ds-label ds-label--inline">{text(view.props.label)}</Checkbox.Label>
      </Checkbox>
      <Errors view={view} class="ds-errors" />
    </div>
  ),

  Slider: view => {
    const {min, max, step} = sliderRange(view);
    return (
      <Slider
        class="ds-slider"
        minValue={min()}
        maxValue={max()}
        step={step()}
        value={[Number(view.props.value ?? min())]}
        onChange={([value]) => view.props.setValue?.(value)}
      >
        <div class="ds-slider__header">
          <Slider.Label class="ds-label">{text(view.props.label)}</Slider.Label>
          <Slider.ValueLabel class="ds-slider__value" />
        </div>
        <Slider.Track class="ds-slider__track">
          <Slider.Fill class="ds-slider__fill" />
          <Slider.Thumb class="ds-slider__thumb">
            <Slider.Input ref={view.accessibilityRef} />
          </Slider.Thumb>
        </Slider.Track>
        <Errors view={view} class="ds-errors" />
      </Slider>
    );
  },

  Tabs: view => {
    const tabs = () => view.props.tabs ?? [];
    return (
      <Tabs class="ds-tabs" defaultValue="0">
        <Tabs.List class="ds-tabs__list">
          <For each={tabs()} keyed={false}>
            {(tab, index) => (
              <Tabs.Trigger class="ds-tabs__trigger" value={String(index)}>
                {text(tab().title)}
              </Tabs.Trigger>
            )}
          </For>
          <Tabs.Indicator class="ds-tabs__indicator" />
        </Tabs.List>
        <For each={tabs()} keyed={false}>
          {(tab, index) => (
            <Tabs.Content class="ds-tabs__content" value={String(index)}>
              {view.buildChild(tab().child)}
            </Tabs.Content>
          )}
        </For>
      </Tabs>
    );
  },

  ChoicePicker: view => {
    const [filter, setFilter] = createSignal('');
    const {options, selected, multiple, choose} = choices(view, filter);
    const label = () =>
      view.props.label ? <span class="ds-label">{text(view.props.label)}</span> : null;
    return (
      <div class="ds-stack">
        <Show when={view.props.filterable}>
          <input
            class="ds-filter"
            type="search"
            placeholder="Filter options…"
            aria-label="Filter options"
            value={filter()}
            onInput={event => setFilter(event.currentTarget.value)}
          />
        </Show>
        <Show
          when={view.props.displayStyle === 'chips'}
          fallback={
            <Show
              when={multiple()}
              fallback={
                <RadioGroup
                  class="ds-stack"
                  value={selected()[0] ?? ''}
                  onChange={value => view.props.setValue?.([value])}
                >
                  <Show when={view.props.label}>
                    <RadioGroup.Label class="ds-label">{text(view.props.label)}</RadioGroup.Label>
                  </Show>
                  <For each={options()}>
                    {option => (
                      <RadioGroup.Item class="ds-radio" value={option.value}>
                        <RadioGroup.ItemInput class="ds-checkbox__input" />
                        <RadioGroup.ItemControl class="ds-radio__control">
                          <RadioGroup.ItemIndicator class="ds-radio__indicator" />
                        </RadioGroup.ItemControl>
                        <RadioGroup.ItemLabel class="ds-label ds-label--inline">
                          {text(option.label)}
                        </RadioGroup.ItemLabel>
                      </RadioGroup.Item>
                    )}
                  </For>
                </RadioGroup>
              }
            >
              {label()}
              <For each={options()}>
                {option => (
                  <Checkbox
                    class="ds-checkbox"
                    checked={selected().includes(option.value)}
                    onChange={checked => choose(option.value, checked)}
                  >
                    <Checkbox.Input class="ds-checkbox__input" />
                    <Checkbox.Control class="ds-checkbox__control">
                      <Checkbox.Indicator class="ds-checkbox__indicator">
                        <Check />
                      </Checkbox.Indicator>
                    </Checkbox.Control>
                    <Checkbox.Label class="ds-label ds-label--inline">
                      {text(option.label)}
                    </Checkbox.Label>
                  </Checkbox>
                )}
              </For>
            </Show>
          }
        >
          {label()}
          {/* Always a multiple group; a mutually exclusive picker keeps the newest pick. */}
          <ToggleGroup
            class="ds-chips"
            multiple
            value={selected()}
            onChange={(values: string[]) => {
              if (multiple()) view.props.setValue?.(values);
              else {
                const added = values.find(value => !selected().includes(value));
                if (added) choose(added, true);
              }
            }}
          >
            <For each={options()}>
              {option => (
                <ToggleGroup.Item class="ds-chip" value={option.value}>
                  {text(option.label)}
                </ToggleGroup.Item>
              )}
            </For>
          </ToggleGroup>
        </Show>
        <Errors view={view} class="ds-errors" />
      </div>
    );
  },
};

/**
 * Returns a copy of `catalog` whose Button, TextField, CheckBox, Slider, Tabs
 * and ChoicePicker are the shadcn-style ones.
 */
export const withShadcnComponents = (catalog: Catalog<SolidCatalogComponent>) =>
  withViews(catalog, views);
