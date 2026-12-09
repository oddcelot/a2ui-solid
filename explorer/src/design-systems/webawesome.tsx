import {createSignal, For, Show} from 'solid-js';
import type {Catalog} from '@a2ui/web_core';
import {createNodeAction, type SolidCatalogComponent} from 'a2ui-solid';
import {choices, Errors, sliderRange, text, type View, type Views, withViews} from './shared';

/*
 * The basic catalog drawn with Web Awesome's components (Lit elements, MIT),
 * in one of its free themes (the classes the playground puts on the surfaces).
 * The elements and styles load when the design system is first picked
 * (webawesome-elements.ts); until then the tags render as plain elements.
 * Live values go to the elements as properties (`prop:`), the rest as
 * attributes. Text, Image, Row, Column, List and the media stay the Solid
 * basic components, restyled by webawesome.css.
 */

/** The basic catalog's Web Awesome themes, as the playground offers them. */
export const WEB_AWESOME_THEMES = [
  {id: 'default', label: 'Default', title: "Web Awesome's foundational theme", palette: 'default'},
  {
    id: 'awesome',
    label: 'Awesome',
    title: 'A bright, playful theme (fonts from fonts.bunny.net)',
    palette: 'bright',
  },
  {
    id: 'shoelace',
    label: 'Shoelace',
    title: 'The look of Shoelace, Web Awesome’s predecessor',
    palette: 'shoelace',
  },
] as const;

export type WebAwesomeTheme = (typeof WEB_AWESOME_THEMES)[number]['id'];

/** The classes that apply a theme, dark, to the surfaces. */
export const webAwesomeClasses = (theme: WebAwesomeTheme) =>
  `wa-dark wa-theme-${theme} wa-palette-${WEB_AWESOME_THEMES.find(item => item.id === theme)!.palette}`;

let radioGroups = 0;

const invalid = (view: View) => view.props.isValid === false;

const views: Views = {
  // primary is the brand accent button, default an outlined neutral one, borderless a plain one.
  Button: view => {
    const action = createNodeAction(() => view.props.action);
    return (
      <wa-button
        class="wa-a2ui-button"
        ref={view.accessibilityRef}
        variant={view.props.variant === 'primary' ? 'brand' : 'neutral'}
        appearance={
          view.props.variant === 'primary'
            ? 'accent'
            : view.props.variant === 'borderless'
              ? 'plain'
              : 'outlined'
        }
        disabled={invalid(view) || action.running()}
        onClick={() => void action.run()}
      >
        {view.props.child ? view.buildChild(view.props.child) : null}
      </wa-button>
    );
  },

  TextField: view => {
    const onInput = (event: Event) =>
      view.props.setValue?.((event.currentTarget as HTMLInputElement).value);
    return (
      <div class="wa-a2ui-stack" data-invalid={invalid(view) ? '' : undefined}>
        <Show
          when={view.props.variant === 'longText'}
          fallback={
            <wa-input
              ref={view.accessibilityRef}
              label={text(view.props.label) || undefined}
              type={
                view.props.variant === 'number'
                  ? 'number'
                  : view.props.variant === 'obscured'
                    ? 'password'
                    : 'text'
              }
              password-toggle={view.props.variant === 'obscured'}
              placeholder={view.props.placeholder}
              prop:value={text(view.props.value)}
              onInput={onInput}
            />
          }
        >
          <wa-textarea
            ref={view.accessibilityRef}
            label={text(view.props.label) || undefined}
            placeholder={view.props.placeholder}
            resize="auto"
            prop:value={text(view.props.value)}
            onInput={onInput}
          />
        </Show>
        <Errors view={view} class="wa-a2ui-errors" />
      </div>
    );
  },

  CheckBox: view => (
    <div class="wa-a2ui-stack">
      <wa-checkbox
        ref={view.accessibilityRef}
        prop:checked={view.props.value === true}
        onChange={(event: Event) =>
          view.props.setValue?.((event.currentTarget as HTMLInputElement).checked)
        }
      >
        {text(view.props.label)}
      </wa-checkbox>
      <Errors view={view} class="wa-a2ui-errors" />
    </div>
  ),

  Slider: view => {
    const {min, max, step} = sliderRange(view);
    return (
      <div class="wa-a2ui-stack wa-a2ui-slider">
        <wa-slider
          ref={view.accessibilityRef}
          label={text(view.props.label) || undefined}
          with-tooltip
          min={min()}
          max={max()}
          step={step()}
          prop:value={Number(view.props.value ?? min())}
          onInput={(event: Event) =>
            view.props.setValue?.(Number((event.currentTarget as HTMLInputElement).value))
          }
        />
        <Errors view={view} class="wa-a2ui-errors" />
      </div>
    );
  },

  Tabs: view => (
    <wa-tab-group class="wa-a2ui-tabs">
      <For each={view.props.tabs ?? []} keyed={false}>
        {(tab, index) => (
          <wa-tab slot="nav" panel={`tab-${index}`}>
            {text(tab().title)}
          </wa-tab>
        )}
      </For>
      <For each={view.props.tabs ?? []} keyed={false}>
        {(tab, index) => (
          <wa-tab-panel name={`tab-${index}`}>{view.buildChild(tab().child)}</wa-tab-panel>
        )}
      </For>
    </wa-tab-group>
  ),

  ChoicePicker: view => {
    const [filter, setFilter] = createSignal('');
    const {options, selected, multiple, choose} = choices(view, filter);
    const chips = () => view.props.displayStyle === 'chips';
    const group = `wa-choice-${++radioGroups}`;
    return (
      <div class="wa-a2ui-stack">
        <Show when={view.props.filterable}>
          <wa-input
            label="Filter options"
            type="search"
            with-clear
            prop:value={filter()}
            onInput={(event: Event) => setFilter((event.currentTarget as HTMLInputElement).value)}
          />
        </Show>
        <Show
          when={multiple()}
          fallback={
            // One choice: a radio group, drawn as buttons for chips.
            <wa-radio-group
              ref={view.accessibilityRef}
              name={group}
              label={text(view.props.label) || undefined}
              orientation={chips() ? 'horizontal' : 'vertical'}
              size={chips() ? 'small' : undefined}
              data-chips={chips() ? '' : undefined}
              prop:value={selected()[0] ?? ''}
              onChange={(event: Event) =>
                choose((event.currentTarget as HTMLInputElement).value, true)
              }
            >
              <For each={options()}>
                {option => (
                  <wa-radio value={option.value} appearance={chips() ? 'button' : 'default'}>
                    {text(option.label)}
                  </wa-radio>
                )}
              </For>
            </wa-radio-group>
          }
        >
          <Show when={view.props.label}>
            <span class="wa-a2ui-label">{text(view.props.label)}</span>
          </Show>
          <Show
            when={chips()}
            fallback={
              <For each={options()}>
                {option => (
                  <wa-checkbox
                    prop:checked={selected().includes(option.value)}
                    onChange={(event: Event) =>
                      choose(option.value, (event.currentTarget as HTMLInputElement).checked)
                    }
                  >
                    {text(option.label)}
                  </wa-checkbox>
                )}
              </For>
            }
          >
            {/* Several choices as chips: toggle buttons, filled while selected. */}
            <div class="wa-a2ui-chips">
              <For each={options()}>
                {option => (
                  <wa-button
                    size="small"
                    pill
                    variant={selected().includes(option.value) ? 'brand' : 'neutral'}
                    appearance={selected().includes(option.value) ? 'filled-outlined' : 'outlined'}
                    aria-pressed={selected().includes(option.value) ? 'true' : 'false'}
                    onClick={() => choose(option.value, !selected().includes(option.value))}
                  >
                    {text(option.label)}
                  </wa-button>
                )}
              </For>
            </div>
          </Show>
        </Show>
        <Errors view={view} class="wa-a2ui-errors" />
      </div>
    );
  },

  Card: view => (
    <wa-card class="wa-a2ui-card">
      {view.props.child ? view.buildChild(view.props.child) : null}
    </wa-card>
  ),

  Divider: view => (
    <wa-divider orientation={view.props.axis === 'vertical' ? 'vertical' : 'horizontal'} />
  ),

  // The trigger opens a dialog with the content; Escape, the close button or a
  // click outside closes it, with Web Awesome's animations.
  Modal: view => {
    const [open, setOpen] = createSignal(false);
    return (
      <>
        <span class="wa-a2ui-trigger" onClick={() => setOpen(true)}>
          {view.props.trigger ? view.buildChild(view.props.trigger) : null}
        </span>
        <wa-dialog
          ref={view.accessibilityRef}
          light-dismiss
          prop:open={open()}
          onWa-after-hide={(event: Event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          {view.props.content ? view.buildChild(view.props.content) : null}
        </wa-dialog>
      </>
    );
  },
};

/**
 * Returns a copy of `catalog` whose inputs, buttons, tabs, cards, dividers and
 * modals are Web Awesome's.
 */
export const withWebAwesomeComponents = (catalog: Catalog<SolidCatalogComponent>) =>
  withViews(catalog, views);
