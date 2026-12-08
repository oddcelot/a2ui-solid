import {createSignal, For, Show} from 'solid-js';
import '@fontsource-variable/roboto-flex';
import '@material/web/button/filled-button.js';
import '@material/web/button/outlined-button.js';
import '@material/web/button/text-button.js';
import '@material/web/checkbox/checkbox.js';
import '@material/web/chips/chip-set.js';
import '@material/web/chips/filter-chip.js';
import '@material/web/radio/radio.js';
import '@material/web/slider/slider.js';
import '@material/web/tabs/primary-tab.js';
import '@material/web/tabs/tabs.js';
import '@material/web/textfield/outlined-text-field.js';
import type {Catalog} from '@a2ui/web_core';
import {createNodeAction, type SolidCatalogComponent} from 'a2ui-solid';
import {choices, Errors, sliderRange, text, type Views, withViews} from './shared';
import './material.css';

/*
 * The basic catalog drawn with Material Web, Google's Material 3 web
 * components (Lit elements), in a Material dark color scheme (material.css).
 * Live values go to the elements as properties (`prop:`), the rest as
 * attributes. The components not listed here are the Solid basic components,
 * restyled by the CSS.
 */

let radioGroups = 0;

const views: Views = {
  Button: view => {
    const action = createNodeAction(() => view.props.action);
    const disabled = () => view.props.isValid === false || action.running();
    const child = () => (view.props.child ? view.buildChild(view.props.child) : null);
    const onClick = () => void action.run();
    // primary is Material's filled button, default its outlined one, borderless its text button.
    return (
      <Show
        when={view.props.variant === 'primary'}
        fallback={
          <Show
            when={view.props.variant === 'borderless'}
            fallback={
              <md-outlined-button
                class="md-button"
                ref={view.accessibilityRef}
                disabled={disabled()}
                onClick={onClick}
              >
                {child()}
              </md-outlined-button>
            }
          >
            <md-text-button
              class="md-button"
              ref={view.accessibilityRef}
              disabled={disabled()}
              onClick={onClick}
            >
              {child()}
            </md-text-button>
          </Show>
        }
      >
        <md-filled-button
          class="md-button"
          ref={view.accessibilityRef}
          disabled={disabled()}
          onClick={onClick}
        >
          {child()}
        </md-filled-button>
      </Show>
    );
  },

  TextField: view => {
    const type = () =>
      view.props.variant === 'longText'
        ? 'textarea'
        : view.props.variant === 'number'
          ? 'number'
          : view.props.variant === 'obscured'
            ? 'password'
            : 'text';
    const errors = () => (view.props.isValid === false ? (view.props.validationErrors ?? []) : []);
    return (
      <md-outlined-text-field
        class="md-field"
        ref={view.accessibilityRef}
        label={text(view.props.label) || undefined}
        type={type()}
        rows={type() === 'textarea' ? 3 : undefined}
        placeholder={view.props.placeholder}
        prop:value={text(view.props.value)}
        error={errors().length > 0}
        error-text={errors().join(' ')}
        onInput={(event: InputEvent) =>
          view.props.setValue?.((event.currentTarget as HTMLInputElement).value)
        }
      />
    );
  },

  CheckBox: view => (
    <div class="md-stack">
      <label class="md-check">
        <md-checkbox
          touch-target="wrapper"
          ref={view.accessibilityRef}
          prop:checked={view.props.value === true}
          onChange={(event: Event) =>
            view.props.setValue?.((event.currentTarget as HTMLInputElement).checked)
          }
        />
        <span>{text(view.props.label)}</span>
      </label>
      <Errors view={view} class="md-errors" />
    </div>
  ),

  Slider: view => {
    const {min, max, step} = sliderRange(view);
    return (
      <div class="md-slider">
        <Show when={view.props.label}>
          <span class="md-label">{text(view.props.label)}</span>
        </Show>
        <md-slider
          labeled
          ref={view.accessibilityRef}
          min={min()}
          max={max()}
          step={step()}
          prop:value={Number(view.props.value ?? min())}
          onInput={(event: Event) =>
            view.props.setValue?.(Number((event.currentTarget as HTMLInputElement).value))
          }
        />
        <Errors view={view} class="md-errors" />
      </div>
    );
  },

  Tabs: view => {
    const [active, setActive] = createSignal(0);
    const tabs = () => view.props.tabs ?? [];
    // A tab list that got shorter falls back to the first tab.
    const current = () => (active() < tabs().length ? active() : 0);
    return (
      <div class="md-tabs">
        <md-tabs
          prop:activeTabIndex={current()}
          onChange={(event: Event) =>
            setActive(
              (event.currentTarget as HTMLElement & {activeTabIndex: number}).activeTabIndex,
            )
          }
        >
          <For each={tabs()} keyed={false}>
            {tab => <md-primary-tab>{text(tab().title)}</md-primary-tab>}
          </For>
        </md-tabs>
        <Show when={tabs()[current()]} keyed>
          {tab => <div class="md-tabs__panel">{view.buildChild(tab.child)}</div>}
        </Show>
      </div>
    );
  },

  ChoicePicker: view => {
    const [filter, setFilter] = createSignal('');
    const {options, selected, multiple, choose} = choices(view, filter);
    const group = `md-choice-${++radioGroups}`;
    return (
      <div class="md-stack">
        <Show when={view.props.label}>
          <span class="md-label">{text(view.props.label)}</span>
        </Show>
        <Show when={view.props.filterable}>
          <md-outlined-text-field
            class="md-field"
            label="Filter options"
            type="search"
            prop:value={filter()}
            onInput={(event: InputEvent) =>
              setFilter((event.currentTarget as HTMLInputElement).value)
            }
          />
        </Show>
        <Show
          when={view.props.displayStyle === 'chips'}
          fallback={
            <div class="md-options" role={multiple() ? 'group' : 'radiogroup'}>
              <For each={options()}>
                {option => (
                  <label class="md-check">
                    <Show
                      when={multiple()}
                      fallback={
                        <md-radio
                          touch-target="wrapper"
                          name={group}
                          value={option.value}
                          prop:checked={selected().includes(option.value)}
                          onChange={() => choose(option.value, true)}
                        />
                      }
                    >
                      <md-checkbox
                        touch-target="wrapper"
                        prop:checked={selected().includes(option.value)}
                        onChange={(event: Event) =>
                          choose(option.value, (event.currentTarget as HTMLInputElement).checked)
                        }
                      />
                    </Show>
                    <span>{text(option.label)}</span>
                  </label>
                )}
              </For>
            </div>
          }
        >
          <md-chip-set>
            <For each={options()}>
              {option => (
                <md-filter-chip
                  label={text(option.label)}
                  prop:selected={selected().includes(option.value)}
                  onClick={(event: MouseEvent) => {
                    const chip = event.currentTarget as HTMLElement & {selected: boolean};
                    // The chip toggles itself; a mutually exclusive picker keeps its pick.
                    if (!multiple() && !chip.selected) chip.selected = true;
                    choose(option.value, chip.selected);
                  }}
                />
              )}
            </For>
          </md-chip-set>
        </Show>
        <Errors view={view} class="md-errors" />
      </div>
    );
  },
};

/**
 * Returns a copy of `catalog` whose Button, TextField, CheckBox, Slider, Tabs
 * and ChoicePicker are Material Web's.
 */
export const withMaterialComponents = (catalog: Catalog<SolidCatalogComponent>) =>
  withViews(catalog, views);
