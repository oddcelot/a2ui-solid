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

import {
  createEffect,
  createSignal,
  type Element,
  For,
  Match,
  Show,
  Switch,
  untrack,
} from 'solid-js';
import {
  ALIGN_MAP,
  type BasicView,
  type ChildToken,
  Children,
  childList,
  defineBasicView,
  JUSTIFY_MAP,
  hostProperty,
  stringProp,
  textOf,
} from './basic-view';
import {
  BUTTON_STYLES,
  CARD_STYLES,
  COLUMN_STYLES,
  LIST_STYLES,
  MODAL_STYLES,
  ROW_STYLES,
  TABS_STYLES,
} from './styles';

/**
 * Row and Column: the host is the flex container of the children, as the
 * Lit element is. A label makes it a named group.
 */
function FlexContainer(props: {readonly view: BasicView}): Element {
  const {view} = props;
  const p = view.props;
  view.styleHost(() => {
    const justify = stringProp(p['justify']);
    const align = stringProp(p['align']);
    return {
      style: {
        'justify-content': justify ? (JUSTIFY_MAP[justify] ?? 'flex-start') : undefined,
        'align-items': align ? (ALIGN_MAP[align] ?? 'stretch') : undefined,
      },
      attributes: {
        'role': view.label() !== undefined ? 'group' : undefined,
        'aria-label': view.label(),
        'aria-description': view.description(),
      },
    };
  });
  return <Children each={childList(p['children'])}>{child => view.buildChild(child)}</Children>;
}

export const Row = defineBasicView('Row', ROW_STYLES, 'box', view => <FlexContainer view={view} />);

export const Column = defineBasicView('Column', COLUMN_STYLES, 'box', view => (
  <FlexContainer view={view} />
));

export const Card = defineBasicView('Card', CARD_STYLES, 'box', view => {
  const {props} = view;
  return (
    <div
      class="a2ui-card"
      role={view.label() !== undefined ? 'region' : undefined}
      aria-label={view.label()}
      aria-description={view.description()}
    >
      <Children each={childList(props['child'] ? [props['child']] : [])}>
        {child => view.buildChild(child)}
      </Children>
    </div>
  );
});

export const Button = defineBasicView('Button', BUTTON_STYLES, 'box', view => {
  const {props} = view;
  const disabled = () => props['isValid'] === false;
  return (
    <button
      type="button"
      class={`a2ui-button a2ui-button-${stringProp(props['variant']) ?? 'default'}`}
      aria-label={view.label()}
      aria-description={view.description()}
      disabled={disabled()}
      onClick={() => {
        if (disabled()) return;
        (props['action'] as (() => void) | undefined)?.();
      }}
    >
      <Children each={childList(props['child'] ? [props['child']] : [])}>
        {child => view.buildChild(child)}
      </Children>
    </button>
  );
});

export const List = defineBasicView('List', LIST_STYLES, 'box', view => {
  const {props} = view;
  // A child that cannot render gets no item: an empty item would still show
  // a marker and take a gap.
  const children = () => childList(props['children']).filter(child => view.canRender(child));
  const direction = () => stringProp(props['direction']) || 'vertical';
  const align = () => stringProp(props['align']);
  const listClass = () => `a2ui-list a2ui-list-${direction()}`;
  const style = () => (align() ? {'align-items': ALIGN_MAP[align()!] ?? 'stretch'} : undefined);
  const {label, description} = view;
  const items = () => (
    <Children each={children()}>{child => <li>{view.buildChild(child)}</li>}</Children>
  );

  return (
    <Switch>
      <Match when={props['listStyle'] === 'ordered'}>
        <ol
          class={listClass()}
          style={style()}
          aria-label={label()}
          aria-description={description()}
        >
          {items()}
        </ol>
      </Match>
      <Match when={props['listStyle'] === 'unordered'}>
        <ul
          class={listClass()}
          style={style()}
          aria-label={label()}
          aria-description={description()}
        >
          {items()}
        </ul>
      </Match>
      <Match when={true}>
        <div
          class={listClass()}
          style={style()}
          role="list"
          aria-label={label()}
          aria-description={description()}
        >
          <Children each={children()}>
            {child => (
              <div class="a2ui-list-item-none" role="listitem">
                {view.buildChild(child)}
              </div>
            )}
          </Children>
        </div>
      </Match>
    </Switch>
  );
});

interface Tab {
  readonly title: unknown;
  readonly child: ChildToken;
}

export const Tabs = defineBasicView('Tabs', TABS_STYLES, 'box', view => {
  const {props} = view;
  const [chosen, setChosen] = createSignal(0);
  const tabs = (): readonly Tab[] => (Array.isArray(props['tabs']) ? (props['tabs'] as Tab[]) : []);
  // A tab list that got shorter falls back to the first tab.
  const active = () => (chosen() < tabs().length ? chosen() : 0);
  hostProperty(view.host, 'activeIndex', () => untrack(active), setChosen);
  const panelId = `${view.domId}-tabpanel`;
  const tabId = (index: number) => `${view.domId}-tab-${index}`;

  return (
    <Show when={Array.isArray(props['tabs'])}>
      <div class="a2ui-tabs">
        <div
          class="a2ui-tab-bar"
          role="tablist"
          aria-label={view.label()}
          aria-description={view.description()}
        >
          {/* By position: the tab list is rebuilt with each change to the props. */}
          <For each={tabs()} keyed={false}>
            {(tab, index) => (
              <button
                type="button"
                role="tab"
                id={tabId(index)}
                aria-selected={index === active() ? 'true' : 'false'}
                aria-controls={panelId}
                class={
                  index === active() ? 'a2ui-tab-button a2ui-tab-button-active' : 'a2ui-tab-button'
                }
                onClick={() => setChosen(index)}
              >
                {textOf(tab().title)}
              </button>
            )}
          </For>
        </div>
        <div
          class="a2ui-tab-content"
          role="tabpanel"
          id={panelId}
          aria-labelledby={tabs()[active()] ? tabId(active()) : undefined}
        >
          <Children each={tabs()[active()]?.child ? [tabs()[active()]!.child] : []}>
            {child => view.buildChild(child)}
          </Children>
        </div>
      </div>
    </Show>
  );
});

export const Modal = defineBasicView('Modal', MODAL_STYLES, 'box', view => {
  const {props} = view;
  const [open, setOpen] = createSignal(false);
  hostProperty(view.host, 'isOpen', () => untrack(open), setOpen);
  let dialog: HTMLDialogElement | undefined;
  // Shown as a modal dialog once rendered, which puts it in the browser's top
  // layer: above the page, closed by Escape, with focus kept inside. Without
  // `showModal()` (jsdom) it is a plain open dialog.
  createEffect(open, isOpen => {
    if (!isOpen || !dialog || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  const single = (key: string): readonly ChildToken[] =>
    props[key] ? [props[key] as ChildToken] : [];

  return (
    <div class="a2ui-modal-wrapper">
      <div class="a2ui-modal-trigger" onClick={() => setOpen(true)}>
        <Children each={single('trigger')}>{child => view.buildChild(child)}</Children>
      </div>
      <Show when={open()}>
        <dialog
          ref={element => (dialog = element)}
          class="a2ui-modal-dialog"
          aria-label={view.label()}
          aria-description={view.description()}
          onClose={() => setOpen(false)}
        >
          <div class="a2ui-modal-overlay" onClick={() => setOpen(false)}>
            <div class="a2ui-modal-content" onClick={event => event.stopPropagation()}>
              <button
                type="button"
                class="a2ui-modal-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
              <Children each={single('content')}>{child => view.buildChild(child)}</Children>
            </div>
          </div>
        </dialog>
      </Show>
    </div>
  );
});
