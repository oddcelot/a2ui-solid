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

import {type Element, Match, Switch} from 'solid-js';
import {
  ALIGN_MAP,
  type BasicView,
  Children,
  childList,
  defineBasicView,
  JUSTIFY_MAP,
  stringProp,
} from './basic-view';
import {BUTTON_STYLES, CARD_STYLES, COLUMN_STYLES, LIST_STYLES, ROW_STYLES} from './styles';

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
